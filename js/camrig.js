// 카메라 도우미 — 관성 없음 · 벽에 닿으면 막지 않고 고양이 쪽으로 당겨서 부드럽게 · 끝까지 당기면 1인칭
import * as THREE from 'three';

// 줌을 당기면 1.3m부터 카메라가 고양이 눈 쪽으로 '쭉' 들어가다가 0.4m에서 완전히 1인칭으로 멈춤 (띡 바뀌지 않게)
const FP_START = 1.3, FP_END = 0.4;
const smooth = x => x * x * (3 - 2 * x);

export function makeCamRig(camera, controls, { allowed, eye, cat, polar = [0.35, Math.PI * 0.47], minDist = 0.55, onFP } = {}) {
  controls.enableDamping = false;            // 손을 떼면 바로 멈춤 (관성 없음)
  controls.minDistance = Math.min(minDist, 0.3);
  controls.zoomSpeed = 1.1;
  controls.minPolarAngle = polar[0]; controls.maxPolarAngle = polar[1];
  let want = camera.position.distanceTo(controls.target), fp = false, k = 0, hold = false, before = want, lastD = want;
  const dir = new THREE.Vector3(), tmp = new THREE.Vector3(), look = new THREE.Vector3(), orb = new THREE.Vector3();
  const fpCam = new THREE.PerspectiveCamera(camera.fov, camera.aspect, 0.03, camera.far);   // 1인칭 화면용 카메라 (조작용 카메라는 그대로 두어 회전·줌이 자연스럽게)
  const rig = {
    get fp() { return fp; },
    get cam() { return k > 0 ? fpCam : camera; },
    get blend() { return k; },   // 화면 그리기·누르기·이름표에 쓰는 카메라
    get want() { return want; }, get dbg() { return { before, lastD, want }; },
    setWant(d) { want = d; },
    hold(on) { hold = on; },                 // 앉을 때 카메라가 따로 움직이는 동안엔 손대지 않음
    // controls.update() 바로 전에: 벽 때문에 당겨졌던 카메라를 원래 거리로 되돌려 둠 (그래야 돌릴 때 걸리지 않음)
    pre() {
      if (hold) return;
      before = want;
      dir.copy(camera.position).sub(controls.target); const L = dir.length();
      // OrbitControls는 손가락 줌을 이벤트 순간에 바로 적용함 → 지난번에 놓아둔 거리와 달라졌으면 그만큼 줌한 것
      if (lastD > 0 && Math.abs(L - lastD) > 1e-3) {
        const r = L / lastD, base = fp ? want : (lastD < want - 0.02 ? lastD : want);
        want = Math.max(controls.minDistance, Math.min(controls.maxDistance, base * r));
      }
      if (L < 1e-4) dir.set(0, 0.6, 1); dir.normalize();
      camera.position.copy(controls.target).addScaledVector(dir, want);
    },
    // controls.update() 바로 뒤에: 실제 위치 정하기
    post() {
      dir.copy(camera.position).sub(controls.target); const L = dir.length() || 1e-4; dir.divideScalar(L);
      // 줌: 벽 때문에 당겨진 상태에서도 손가락을 오므리고 펴는 만큼 바로 반응 (보이는 거리 기준으로)
      if (hold) want = L;   // 앉을 때 카메라가 따로 움직이는 중
      else if (Math.abs(L - before) > 1e-3) want = Math.max(controls.minDistance, Math.min(controls.maxDistance, L));
      // 1인칭 섞임 정도 k (0 = 보통 시점, 1 = 고양이 눈)
      k = want >= FP_START ? 0 : want <= FP_END ? 1 : smooth((FP_START - want) / (FP_START - FP_END));
      // 1인칭에 가까울수록 위·아래로 더 많이 둘러볼 수 있음 (위로 ~60°, 아래로 ~70°)
      controls.maxPolarAngle = polar[1] + (Math.PI * 0.86 - polar[1]) * k;
      controls.minPolarAngle = Math.min(polar[0], polar[0] + (Math.PI * 0.1 - polar[0]) * k);
      const nowFP = k > 0.6;
      if (nowFP !== fp) { fp = nowFP; onFP && onFP(fp); }
      const lim = allowed ? allowed(controls.target, dir, want) : want;
      const d = Math.max(k > 0 ? 0.05 : 0.35, Math.min(want, lim));
      orb.copy(controls.target).addScaledVector(dir, d);
      camera.position.copy(orb); lastD = d; camera.lookAt(controls.target);
      if (k > 0) {   // 보통 시점 자리 → 고양이 눈 자리로 부드럽게 옮겨 가며, 보는 방향은 그대로
        if (fpCam.aspect !== camera.aspect || fpCam.fov !== camera.fov) { fpCam.aspect = camera.aspect; fpCam.fov = camera.fov; fpCam.updateProjectionMatrix(); }
        eye(tmp); fpCam.position.lerpVectors(orb, tmp, k);
        look.copy(fpCam.position).sub(dir); fpCam.lookAt(look);
        if (cat) cat.root.visible = k < 0.45 && d > 0.85;   // 얼굴을 지나가는 순간부터 내 몸은 숨김
        return;
      }
      if (cat) cat.root.visible = d > 0.85;   // 벽 때문에 너무 가까워지면 내 고양이를 잠깐 숨김 (몸 속이 보이지 않게)
      camera.lookAt(controls.target);
    },
  };
  return rig;
}

// 상자(방 벽) 안에서 target → dir 방향으로 얼마나 멀리 갈 수 있는지
export function boxReach(b, t, d, pad = 0.18) {
  let m = Infinity;
  const ax = [['x', b.x0, b.x1], ['y', b.y0, b.y1], ['z', b.z0, b.z1]];
  for (const [k, lo, hi] of ax) {
    const v = d[k]; if (Math.abs(v) < 1e-6) continue;
    const s = v > 0 ? (hi - pad - t[k]) / v : (lo + pad - t[k]) / v;
    if (s < m) m = s;
  }
  return Math.max(0.35, m);
}

// 아무 조건(ok) 이나: 처음으로 안 되는 지점 바로 앞까지
export function rayReach(t, d, want, ok, steps = 28) {
  const p = new THREE.Vector3(); let good = 0;
  for (let i = 1; i <= steps; i++) { const s = want * i / steps; p.copy(t).addScaledVector(d, s); if (!ok(p)) return Math.max(0.35, good - 0.1); good = s; }
  return want;
}
