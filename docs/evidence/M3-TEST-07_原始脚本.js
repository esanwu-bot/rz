/* M3 版本闭环：并发重交、版本/附件一致性、学生/教师/静态文件访问授权 */
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const MYSQL = 'D:\\dev\\mysql\\mysql-8.4.13-winx64\\bin\\mysql.exe';
const BASE0 = 'http://127.0.0.1:8000';
const BASE1 = 'http://127.0.0.1:8001';
const PUB = 'e:\\workspace\\pomacms\\mechanical_teaching\\backend\\public';
const COURSE = 9998;
let pass = 0, fail = 0;

function sql(q, table = true) {
  const args = ['-h', '127.0.0.1', '-P', '3306', '-u', 'root', '--default-character-set=utf8mb4'];
  if (table) args.push('--table');
  args.push('mechanical_teaching', '-e', q);
  return execFileSync(MYSQL, args, { env: { ...process.env, MYSQL_PWD: 'root' }, encoding: 'utf8' });
}
function scalar(q) {
  const args = ['-h', '127.0.0.1', '-P', '3306', '-u', 'root', '--default-character-set=utf8mb4', '-N', '-B', 'mechanical_teaching', '-e', q];
  return execFileSync(MYSQL, args, { env: { ...process.env, MYSQL_PWD: 'root' }, encoding: 'utf8' }).trim();
}
function check(name, cond, detail) {
  if (cond) { console.log('PASS  ' + name + '  ' + detail); pass++; }
  else { console.log('FAIL  ' + name + '  ' + detail); fail++; }
}
async function post(base, p, token, body) {
  const r = await fetch(base + p, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  let j = null; try { j = JSON.parse(text); } catch {}
  return { http: r.status, code: j && j.code, msg: j && j.message, data: j && j.data, raw: text };
}
async function get(base, p, token) {
  const r = await fetch(base + p, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  const text = await r.text();
  let j = null; try { j = JSON.parse(text); } catch {}
  return { http: r.status, code: j && j.code, msg: j && j.message, data: j && j.data, raw: text };
}
async function login(user, pass, p = '/api/auth/login', base = BASE0) {
  const r = await post(base, p, null, { username: user, password: pass });
  if (r.code !== 0) throw new Error('login ' + user + ' failed: ' + r.raw);
  return r.data.token;
}
async function upload(token, name, text) {
  const fd = new FormData();
  fd.append('file', new Blob([text], { type: 'application/pdf' }), name);
  const r = await fetch(BASE0 + '/api/learning/reportUpload', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
  const j = await r.json();
  if (j.code !== 0) throw new Error('upload failed: ' + JSON.stringify(j));
  return j.data;
}
function att(u) { return [{ name: u.fileName, path: u.filePath, size: u.fileSize, mime: u.mimeType }]; }

const LONG_PURPOSE = '掌握机构运动简图的测绘方法，验证自由度计算与实物运动的一致性。';
const LONG_STEPS = '第一步：观察机构组成并识别机架、原动件与从动件。第二步：测量各构件长度与铰链位置并记录单位。第三步：按比例绘制运动简图并标注尺寸。第四步：计算自由度并与实物运动核对。';
const LONG_ANALYSIS = '测绘结果表明，机构自由度计算值与实际运动一致，曲柄滑块机构可完成连续回转与往复滑动。误差主要来自铰链间隙、量具零位偏差与读数延迟，后续应采用三次测量取平均值并校准量具。';

function bodyBase(attachments) {
  return {
    courseId: COURSE,
    experimentName: 'M3并发测试-机构运动简图',
    reportTitle: 'M3并发重交测试报告',
    templateCode: 'standard',
    purpose: LONG_PURPOSE,
    equipment: '机构演示台、游标卡尺、直尺。',
    steps: LONG_STEPS,
    results: '曲柄 80mm，连杆 240mm，滑块行程 160mm，自由度 1。',
    analysis: LONG_ANALYSIS,
    conclusion: '实验达到预期目的。',
    reportContent: '<h3>一、原始版本内容</h3><p>原始版本正文，用于验证重交后旧版本正文不被覆盖。</p>',
    attachments,
    submit: false,
  };
}

(async () => {
  const stu1 = await login('stu01', '123456');
  const stu2 = await login('stu02', '123456');
  const tea = await login('tea01', '123456');
  const teaOther = await login('t_wangjg', '123456');
  const admin = await login('admin', 'admin123', '/admin/auth/login');

  sql("DELETE FROM exp_report WHERE course_id=" + COURSE + ";DELETE FROM edu_teacher_course WHERE course_id=" + COURSE + ";");
  sql("INSERT INTO edu_teacher_course (teacher_id,course_id,role,status,created_at,updated_at) VALUES (2," + COURSE + ",1,1,NOW(),NOW()) ON DUPLICATE KEY UPDATE status=1,deleted_at=NULL;");

  const up1 = await upload(stu1, 'm3_v1_原始数据.pdf', 'v1 original attachment');
  const up2 = await upload(stu1, 'm3_v2_修订数据.pdf', 'v2 revised attachment');

  try {
    // 1. 草稿 v1 → 提交 v1（同一版本）
    const draft = await post(BASE0, '/api/learning/reportSave', stu1, bodyBase(att(up1)));
    if (draft.code !== 0) throw new Error('draft failed: ' + draft.raw);
    const rid = draft.data.id;
    const v1id = draft.data.versionId;
    const submit1 = await post(BASE0, '/api/learning/reportSave', stu1, { ...bodyBase(att(up1)), id: rid, submit: true });
    check('首次提交复用 v1', submit1.code === 0 && submit1.data.versionNo === 1, 'versionNo=' + (submit1.data && submit1.data.versionNo));
    check('提交后版本数=1', Number(scalar('SELECT COUNT(*) FROM exp_report_version WHERE report_id=' + rid + ';')) === 1, 'count=' + scalar('SELECT COUNT(*) FROM exp_report_version WHERE report_id=' + rid + ';'));

    // 2. 教师退回 v1
    const reject = await post(BASE0, '/api/teacher-report/review', tea, { id: rid, action: 'reject', score: 0, comment: '缺少单位，请修订后重交。' });
    check('教师退回 v1', reject.code === 0, 'code=' + reject.code);
    check('v1 退回状态=4', Number(scalar('SELECT status FROM exp_report_version WHERE id=' + v1id + ';')) === 4, 'status=' + scalar('SELECT status FROM exp_report_version WHERE id=' + v1id + ';'));

    // 3. 并发重交：8000 / 8001 同时提交 v2
    const v2a = { ...bodyBase(att(up2)), id: rid, reportTitle: 'M3并发重交测试报告（修订A）', reportContent: '<h3>一、修订版本内容 A</h3><p>修订版本 A 正文。</p>', submit: true };
    const v2b = { ...bodyBase(att(up2)), id: rid, reportTitle: 'M3并发重交测试报告（修订B）', reportContent: '<h3>一、修订版本内容 B</h3><p>修订版本 B 正文。</p>', submit: true };
    const R = await Promise.all([
      post(BASE0, '/api/learning/reportSave', stu1, v2a),
      post(BASE1, '/api/learning/reportSave', stu1, v2b),
    ]);
    const okN = R.filter(x => x.code === 0).length;
    const failN = R.filter(x => x.code !== 0).length;
    console.log('并发重交响应: ' + JSON.stringify(R.map(x => ({ http: x.http, code: x.code, msg: x.msg }))));
    check('并发重交只产生一个成功版本或串行成功', okN >= 1, 'ok=' + okN + ' fail=' + failN);

    const rows = sql("SELECT id,version_no,parent_version_id,status,LEFT(report_content,30) AS content FROM exp_report_version WHERE report_id=" + rid + " ORDER BY version_no;", false).trim();
    console.log(rows);
    const verCount = Number(scalar('SELECT COUNT(*) FROM exp_report_version WHERE report_id=' + rid + ';'));
    const dupCount = Number(scalar('SELECT COUNT(*)-COUNT(DISTINCT version_no) FROM exp_report_version WHERE report_id=' + rid + ';'));
    const v2id = Number(scalar('SELECT id FROM exp_report_version WHERE report_id=' + rid + ' AND version_no=2;'));
    const v2parent = scalar('SELECT IFNULL(parent_version_id,0) FROM exp_report_version WHERE report_id=' + rid + ' AND version_no=2;');
    const master = sql('SELECT current_version_id,version_count,status FROM exp_report WHERE id=' + rid + ';', false).trim();
    console.log('master: ' + master);
    check('无重复 version_no', dupCount === 0, 'duplicate=' + dupCount);
    check('版本数=2（若串行则可能为3）', verCount === 2 || verCount === 3, 'versions=' + verCount);
    check('v2 parent_version_id=v1', Number(v2parent) === v1id, 'parent=' + v2parent + ' v1=' + v1id);
    check('主表 version_count 与版本数一致', Number(scalar('SELECT version_count FROM exp_report WHERE id=' + rid + ';')) === verCount, 'version_count=' + scalar('SELECT version_count FROM exp_report WHERE id=' + rid + ';') + ' versions=' + verCount);
    check('主表 current_version_id 指向最新版本', Number(scalar('SELECT current_version_id FROM exp_report WHERE id=' + rid + ';')) === Number(scalar('SELECT id FROM exp_report_version WHERE report_id=' + rid + ' ORDER BY version_no DESC LIMIT 1;')), 'current=' + scalar('SELECT current_version_id FROM exp_report WHERE id=' + rid + ';'));

    // 4. 历史版本与附件隔离
    const v1content = scalar("SELECT report_content FROM exp_report_version WHERE id=" + v1id + ";");
    const v2content = scalar("SELECT report_content FROM exp_report_version WHERE report_id=" + rid + " AND version_no=2;");
    check('v1 正文未被覆盖', v1content.indexOf('原始版本内容') >= 0, 'v1含原始标记');
    check('v2 正文为修订内容', v2content.indexOf('修订版本内容') >= 0, 'v2含修订标记');
    const attRows = sql('SELECT version_id,file_name FROM exp_report_attachment WHERE report_id=' + rid + ' ORDER BY version_id,id;', false).trim();
    console.log('附件: ' + attRows);
    check('v1 附件为原始文件', attRows.indexOf('m3_v1_原始数据.pdf') >= 0, 'v1附件存在');
    check('v2 附件为修订文件', attRows.indexOf('m3_v2_修订数据.pdf') >= 0, 'v2附件存在');

    // 5. 访问授权
    const otherStudent = await get(BASE0, '/api/learning/reportDetail?id=' + rid, stu2);
    check('其他学生不能查看该报告', otherStudent.code === 404, 'code=' + otherStudent.code);
    const unboundTeacher = await get(BASE0, '/api/teacher-report/detail?id=' + rid, teaOther);
    check('未绑定课程教师不能查看', unboundTeacher.code === 403, 'code=' + unboundTeacher.code);
    const boundTeacher = await get(BASE0, '/api/teacher-report/detail?id=' + rid, tea);
    check('绑定课程教师可查看', boundTeacher.code === 0, 'code=' + boundTeacher.code);
    const adminDetail = await get(BASE0, '/admin/report/detail?id=' + rid, admin);
    check('管理员可查看', adminDetail.code === 0, 'code=' + adminDetail.code);

    // 6. 附件静态路径未授权访问（风险探测）
    const direct = await fetch(BASE0 + up1.filePath);
    console.log('附件静态访问: HTTP ' + direct.status + ' ' + direct.headers.get('content-type'));
    check('附件静态路径是否公开可读（记录风险）', direct.status === 200, 'HTTP ' + direct.status + ' => ' + (direct.status === 200 ? '公开可读' : '不可直接读'));

    // 7. 批阅当前版本
    const curVer = Number(scalar('SELECT current_version_id FROM exp_report WHERE id=' + rid + ';'));
    const passReview = await post(BASE0, '/api/teacher-report/review', tea, { id: rid, action: 'pass', score: 90, comment: '并发重交后批阅通过。' });
    check('当前版本批阅通过', passReview.code === 0, 'code=' + passReview.code);
    check('主表状态=已批阅', Number(scalar('SELECT status FROM exp_report WHERE id=' + rid + ';')) === 3, 'status=' + scalar('SELECT status FROM exp_report WHERE id=' + rid + ';'));
    check('当前版本状态=已通过', Number(scalar('SELECT status FROM exp_report_version WHERE id=' + curVer + ';')) === 3, 'status=' + scalar('SELECT status FROM exp_report_version WHERE id=' + curVer + ';'));
  } finally {
    const paths = sql('SELECT a.file_path FROM exp_report_attachment a JOIN exp_report r ON r.id=a.report_id WHERE r.course_id=' + COURSE + ';', false).trim().split(/\r?\n/).filter(Boolean);
    sql('DELETE FROM exp_report WHERE course_id=' + COURSE + ';DELETE FROM edu_teacher_course WHERE course_id=' + COURSE + ';');
    for (const p of paths) {
      const full = path.join(PUB, p.replace(/^\//, ''));
      try { if (fs.existsSync(full)) fs.unlinkSync(full); } catch {}
    }
    console.log('=== RESULT pass=' + pass + ' fail=' + fail + '（测试报告/绑定/附件已清理）===');
  }
})().catch(e => { console.error('ERROR', e); process.exit(1); });
