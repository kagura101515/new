//初期設定
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
);
camera.position.set(0, 5, 10);

const renderer = new THREE.WebGLRenderer({
  canvas: document.querySelector("#myCanvas"),
});
renderer.setSize(window.innerWidth, window.innerHeight);

// 目盛
const gridHelper = new THREE.GridHelper(30, 60, 0x888888, 0x444444);
scene.add(gridHelper);

// プレイヤー（立方体）
const geometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
const cube = new THREE.Mesh(geometry, material);
scene.add(cube);

// 弾の設定
const gunGeometry = new THREE.BoxGeometry(0.2, 0.2, 0.3);
const gunMaterial = new THREE.MeshBasicMaterial({ color: 0xdc143c });
const gunClone = []; // 弾を保管する配列
const gunSpeed = 0.15;
let attackedReady = false;
let attackedInterval = -1;


// 弾危機
const gunDangerGeometry = new THREE.RingGeometry(0, 12, 128);
const gunDangerMaterial = new THREE.MeshBasicMaterial({
  color: 0xdc143c,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.3,
});
let gunDangerClones = [];

// 弾危機2
const gunDanger2Geometry = new THREE.RingGeometry(0, 12, 128);
const gunDanger2Material = new THREE.MeshBasicMaterial({
  color: 0xdc143c,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.6,
});
let gunDanger2Clones = [];

// 帯状危険エリアの設定
const planeDangerGeometry = new THREE.PlaneGeometry(2, 5);
const planeDangerMaterial = new THREE.MeshBasicMaterial({
  color: 0xdc143c,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.3,
});
let planeDangerClones = [];

// 滑らかな円運動のためのパラメーター
let currentAngle = 0;
let angularVelocity = 0;
const acceleration = 0.002;
const friction = 0.92;
const orbitRadius = 10;
const orbitRadiusCamera = orbitRadius + 5;

// キーの状態管理
const keysPressed = {};

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  keysPressed[key] = true;
}); // 修正: keydownの閉じカッコを補正

document.addEventListener("keyup", (event) => {
  keysPressed[event.key.toLowerCase()] = false;
});

// 弾危機 生成
function spawnGunDanger() {
  const gunDanger = new THREE.Mesh(gunDangerGeometry, gunDangerMaterial);
  gunDanger.rotation.x = Math.PI / -2;
  gunDanger.position.y = 0.1;
  gunDanger.scale.setScalar(0);
  scene.add(gunDanger);
  gunDangerClones.push({
    mesh: gunDanger,
    life: 120,
  });
}

function spawnGunDanger2() {
  const gunDanger2 = new THREE.Mesh(gunDanger2Geometry, gunDanger2Material);
  gunDanger2.rotation.x = Math.PI / -2;
  gunDanger2.position.y = 0.11;
  gunDanger2.scale.setScalar(0);
  scene.add(gunDanger2);
  gunDanger2Clones.push({
    mesh: gunDanger2,
    life: 60,
  });
}

function spawnBullet() {
  for (let gunCloneCount = 60; gunCloneCount > 0; gunCloneCount--) {
    const gunCube = new THREE.Mesh(gunGeometry, gunMaterial);
    scene.add(gunCube);

    const gunDirection = new THREE.Vector3(
      Math.random() - 0.5,
      0,
      Math.random() - 0.5,
    ).normalize();

    const gunVelocity = gunDirection.multiplyScalar(gunSpeed);

    gunClone.push({
      mesh: gunCube,
      velocity: gunVelocity,
      life: 180,
    });
  }
}

// 帯状危険エリア 生成 (プレイヤー直下から90度間隔で4つ ＋ 2枚目が伸びて色を濃くする)
function spawnPlaneDanger() {
  const count = 4;
  const radius = orbitRadius;

  for (let i = 0; i < count; i++) {
    // プレイヤーの位置(currentAngle)を基準に90度(PI / 2)刻みで展開
    const angle = currentAngle + (i * Math.PI) / 2;

    // --- 1枚目（ベースエリア：固定表示） ---
    const planeDanger1 = new THREE.Mesh(
      planeDangerGeometry,
      planeDangerMaterial,
    );
    planeDanger1.position.x = radius * Math.sin(angle);
    planeDanger1.position.z = radius * Math.cos(angle);
    planeDanger1.position.y = 0.1;
    planeDanger1.lookAt(0, 0, 0);
    planeDanger1.rotateX(THREE.MathUtils.degToRad(90));
    scene.add(planeDanger1);

    planeDangerClones.push({
      mesh: planeDanger1,
      life: 180,
      type: "base",
    });

    // --- 2枚目（重ねて中心へ伸びるアニメーション付きエリア） ---
    const planeDanger2 = new THREE.Mesh(
      planeDangerGeometry,
      planeDangerMaterial,
    );
    planeDanger2.position.x = radius * Math.sin(angle);
    planeDanger2.position.z = radius * Math.cos(angle);
    planeDanger2.position.y = 0.12; // チラつき防止のため少し上に配置
    planeDanger2.lookAt(0, 0, 0);
    planeDanger2.rotateX(THREE.MathUtils.degToRad(90));

    // 最初は縦幅(scale.y)を小さくしておく
    planeDanger2.scale.y = 1;
    scene.add(planeDanger2);

    planeDangerClones.push({
      mesh: planeDanger2,
      life: 180,
      type: "growing",
    });
  }
}

// --- 描画・更新ループ ---
function animate() {
  // 1. 移動操作（A/Dキー）
  if (keysPressed["a"]) angularVelocity -= acceleration;
  if (keysPressed["d"]) angularVelocity += acceleration;
  if (keysPressed["i"]) spawnGunDanger();
  if (keysPressed["u"]) spawnPlaneDanger();


  currentAngle += angularVelocity;
  angularVelocity *= friction;

  // 2. プレイヤー位置の更新
  cube.position.x = orbitRadius * Math.sin(currentAngle);
  cube.position.z = orbitRadius * Math.cos(currentAngle);
  cube.position.y = 0.5;
  cube.lookAt(0, 0, 0);

  // 弾危機（1段階目）の制御
  for (let i = gunDangerClones.length - 1; i >= 0; i--) {
    const gunDangerItem = gunDangerClones[i];

    gunDangerItem.life--;

    if (gunDangerItem.life >= 60) {
      gunDangerItem.mesh.scale.setScalar(gunDangerItem.mesh.scale.x + 1 / 60);
    }
    if (gunDangerItem.life === 60) {
      spawnGunDanger2();
    }

    if (gunDangerItem.life === 0) {
      scene.remove(gunDangerItem.mesh);
      gunDangerItem.mesh.geometry.dispose();
      gunDangerClones.splice(i, 1);
    }
  }

  // 弾危機（2段階目）の制御
  for (let i = gunDanger2Clones.length - 1; i >= 0; i--) {
    const gunDanger2Item = gunDanger2Clones[i];
    gunDanger2Item.life--;

    gunDanger2Item.mesh.scale.setScalar(gunDanger2Item.mesh.scale.x + 1 / 60);

    if (gunDanger2Item.life === 0) {
      spawnBullet();
      scene.remove(gunDanger2Item.mesh);
      gunDanger2Item.mesh.geometry.dispose();
      gunDanger2Clones.splice(i, 1);
    }
  }

  // 3. 弾の移動 & 寿命（life）管理
  for (let i = gunClone.length - 1; i >= 0; i--) {
    const item = gunClone[i];

    item.mesh.position.add(item.velocity);
    item.life--;

    if (item.life <= 0) {
      scene.remove(item.mesh);
      item.mesh.geometry.dispose();
      gunClone.splice(i, 1);
    }
  }

  // 4. 帯状危険エリアの寿命管理 ＆ 2枚目の伸長（scale.y）アニメーション
  for (let i = planeDangerClones.length - 1; i >= 0; i--) {
    const item = planeDangerClones[i];
    item.life--;

    // 2枚目のメッシュのみ時間をかけて伸びる
    if (item.type === "growing") {
      if (item.life <= 180){
      const progress = (180 - item.life) / 180; // 0.0 → 1.0 に増加
      item.mesh.scale.y = THREE.MathUtils.lerp(0.1, 1.5, progress); // Y軸（縦幅）を拡大
    };};

    if (item.life <= 0) {
      scene.remove(item.mesh);
      item.mesh.geometry.dispose();
      planeDangerClones.splice(i, 1);
    };
  };

  // タイマー管理
  attackedInterval--;
  if (attackedInterval === 0) {
    attackedReady = true;
    attackedInterval = 180;
  };

  if (attackedReady === true) {
    spawnGunDanger();
    spawnPlaneDanger();
    attackedReady = false;
  };

  // 5. カメラの追従
  camera.lookAt(cube.position);
  camera.position.x = orbitRadiusCamera * Math.sin(currentAngle);
  camera.position.z = orbitRadiusCamera * Math.cos(currentAngle);

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();
