import gsap from "gsap";
import * as THREE from "three";

function createCurvedPageGeometry(width, height, archSign = 1) {
  const geo = new THREE.PlaneGeometry(width, height, 24, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const norm = (x + width / 2) / width; // 0..1 across page
    const curve = Math.sin(norm * Math.PI) * 0.22 * archSign;
    pos.setZ(i, curve);
  }
  geo.computeVertexNormals();
  return geo;
}

export function mountHeroBook(container) {
  if (!container) return () => {};

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer;

  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    container.innerHTML = `
      <div class="hero-fallback">
        <div class="eyebrow">Interactive Studio</div>
        <h3 style="font-size:1.75rem;margin-bottom:0.5rem;">Craft Your Next Chapter</h3>
        <p style="max-width:34ch;">Write stories, poems, and essays with genre-aware AI critique and peer circles.</p>
      </div>
    `;
    return () => {};
  }

  const width = container.clientWidth || 500;
  const height = container.clientHeight || 410;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
  camera.position.set(0, 2.4, 5.2);
  camera.lookAt(0, 0, 0);

  // Warm editorial lighting
  const ambient = new THREE.AmbientLight(0xfff7ed, 0.85);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfff3e0, 1.4);
  keyLight.position.set(4, 6, 5);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x5b4b8a, 1.1, 15);
  rimLight.position.set(-3.5, 2.5, -2);
  scene.add(rimLight);

  // Book group
  const bookGroup = new THREE.Group();
  scene.add(bookGroup);

  const coverMat = new THREE.MeshStandardMaterial({
    color: 0x262330,
    roughness: 0.65,
    metalness: 0.1,
  });
  const pageMat = new THREE.MeshStandardMaterial({
    color: 0xfaf7f2,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  // Left & Right Hardcover boards
  const boardGeo = new THREE.BoxGeometry(2.15, 0.08, 2.95);
  const leftCover = new THREE.Mesh(boardGeo, coverMat);
  leftCover.position.set(-1.12, -0.06, 0);
  leftCover.rotation.z = 0.06;

  const rightCover = new THREE.Mesh(boardGeo, coverMat);
  rightCover.position.set(1.12, -0.06, 0);
  rightCover.rotation.z = -0.06;

  const spineGeo = new THREE.CylinderGeometry(0.1, 0.1, 2.95, 16);
  spineGeo.rotateX(Math.PI / 2);
  const spine = new THREE.Mesh(spineGeo, coverMat);
  spine.position.set(0, -0.1, 0);

  bookGroup.add(leftCover, rightCover, spine);

  // Curved pages
  const leftPageGeo = createCurvedPageGeometry(2.0, 2.78, 1);
  leftPageGeo.rotateX(-Math.PI / 2);
  const leftPage = new THREE.Mesh(leftPageGeo, pageMat);
  leftPage.position.set(-1.05, 0.03, 0);
  leftPage.rotation.z = 0.05;

  const rightPageGeo = createCurvedPageGeometry(2.0, 2.78, 1);
  rightPageGeo.rotateX(-Math.PI / 2);
  const rightPage = new THREE.Mesh(rightPageGeo, pageMat);
  rightPage.position.set(1.05, 0.03, 0);
  rightPage.rotation.z = -0.05;

  // Turning center page
  const turnPageGeo = createCurvedPageGeometry(1.96, 2.74, 1);
  turnPageGeo.translate(0.98, 0, 0);
  turnPageGeo.rotateX(-Math.PI / 2);
  const turnPage = new THREE.Mesh(turnPageGeo, pageMat);
  turnPage.position.set(0, 0.06, 0);

  bookGroup.add(leftPage, rightPage, turnPage);

  // Subtle ink/dust particles
  const particleCount = window.innerWidth < 768 ? 35 : 70;
  const pGeo = new THREE.BufferGeometry();
  const pPositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * 7;
    pPositions[i * 3 + 1] = (Math.random() - 0.3) * 3.5;
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 4;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0x5b4b8a,
    size: 0.045,
    transparent: true,
    opacity: 0.45,
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);

  // GSAP entrance
  if (!reducedMotion) {
    bookGroup.scale.set(0.86, 0.86, 0.86);
    gsap.to(bookGroup.scale, { x: 1, y: 1, z: 1, duration: 1.0, ease: "power3.out" });
  }

  let mouseX = 0;
  let mouseY = 0;
  let scrollProgress = 0;

  const onMouseMove = (e) => {
    const rect = container.getBoundingClientRect();
    mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    mouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };

  const onScroll = () => {
    scrollProgress = Math.min(1, window.scrollY / 600);
  };

  const onResize = () => {
    const w = container.clientWidth || 500;
    const h = container.clientHeight || 410;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  container.addEventListener("mousemove", onMouseMove);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);

  let frameId = 0;
  let isVisible = true;
  const clock = new THREE.Clock();

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.05 }
  );
  observer.observe(container);

  const animate = () => {
    frameId = requestAnimationFrame(animate);
    if (!isVisible) return;
    const t = clock.getElapsedTime();

    if (!reducedMotion) {
      bookGroup.position.y = Math.sin(t * 1.1) * 0.07;
      bookGroup.rotation.y += (mouseX * 0.22 - bookGroup.rotation.y) * 0.05;
      bookGroup.rotation.x += (mouseY * 0.1 - bookGroup.rotation.x) * 0.05;

      const targetTurn = 0.25 + scrollProgress * 2.4 + Math.sin(t * 0.6) * 0.08;
      turnPage.rotation.z = targetTurn;
      particles.rotation.y = t * 0.03;
    }

    renderer.render(scene, camera);
  };
  animate();

  return () => {
    observer.disconnect();
    cancelAnimationFrame(frameId);
    container.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);

    [boardGeo, spineGeo, leftPageGeo, rightPageGeo, turnPageGeo, pGeo].forEach((g) => g.dispose());
    [coverMat, pageMat, pMat].forEach((m) => m.dispose());
    renderer.dispose();
  };
}
