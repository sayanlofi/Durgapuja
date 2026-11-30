import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { Sparkles, BookOpen, Compass } from 'lucide-react';
import { translations } from '../lib/translations';

interface Hero3DCanvasProps {
  lang: 'bn' | 'en';
  onExploreClick: () => void;
}

export const Hero3DCanvas: React.FC<Hero3DCanvasProps> = ({ lang, onExploreClick }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hasWebGL, setHasWebGL] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const t = translations[lang];

  useEffect(() => {
    // Check reduced motion
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(motionQuery.matches);

    if (!mountRef.current) return;

    // Detect WebGL capability
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) {
        setHasWebGL(false);
        return;
      }
    } catch (e) {
      setHasWebGL(false);
      return;
    }

    const container = mountRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Scene, Camera, Renderer
    const scene = new THREE.Scene();
    // Warm autumn evening gradient background sky color
    scene.background = new THREE.Color(0x1a0f1d);
    scene.fog = new THREE.FogExp2(0x1a0f1d, 0.025);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.set(0, 0, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    // Ambient & Warm Point Lights
    const ambientLight = new THREE.AmbientLight(0xffedd5, 0.7);
    scene.add(ambientLight);

    const goldLight = new THREE.PointLight(0xf4a259, 2.5, 30);
    goldLight.position.set(0, 2, 5);
    scene.add(goldLight);

    const redLight = new THREE.PointLight(0xb8252a, 1.8, 25);
    redLight.position.set(-4, -2, 3);
    scene.add(redLight);

    // 1. 3D Rotating Alpona / Mandala Disc
    const alponaGroup = new THREE.Group();
    const radius = 3.5;
    const segments = 64;
    const circleGeo = new THREE.RingGeometry(0.2, radius, segments);
    
    // Canvas texture for traditional white Alpona floral motif
    const alponaCanvas = document.createElement('canvas');
    alponaCanvas.width = 512;
    alponaCanvas.height = 512;
    const ctx = alponaCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;

      // Outer petal rings
      const cx = 256, cy = 256;
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angle) * 160, cy + Math.sin(angle) * 160, 30, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Inner Alpona lotus flower
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(angle) * 70, cy + Math.sin(angle) * 70, 45, 20, angle, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, 35, 0, Math.PI * 2);
      ctx.fillStyle = '#F4A259';
      ctx.fill();
      ctx.stroke();
    }

    const alponaTex = new THREE.CanvasTexture(alponaCanvas);
    const alponaMat = new THREE.MeshBasicMaterial({
      map: alponaTex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const alponaMesh = new THREE.Mesh(circleGeo, alponaMat);
    alponaGroup.add(alponaMesh);
    alponaGroup.position.set(0, 0.2, -2);
    alponaGroup.rotation.x = -Math.PI / 4;
    scene.add(alponaGroup);

    // 2. Shiuli Petals & Kash Flowers Particle System
    const particleCount = 180;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const speeds = new Float32Array(particleCount);

    const cWhite = new THREE.Color(0xffffff);
    const cOrange = new THREE.Color(0xf97316); // Shiuli stem orange
    const cGold = new THREE.Color(0xfacc15);   // Diyas glow

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = Math.random() * 12 - 4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 12;

      speeds[i] = 0.005 + Math.random() * 0.012;

      const randColor = Math.random();
      const col = randColor > 0.6 ? cOrange : randColor > 0.3 ? cWhite : cGold;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const particleMat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.85
    });

    const particleSystem = new THREE.Points(particleGeo, particleMat);
    scene.add(particleSystem);

    // 3. Floating 3D Diyas (Oil Lamps)
    const diyas: THREE.Group[] = [];
    for (let i = 0; i < 5; i++) {
      const diyaGroup = new THREE.Group();
      // Clay bowl
      const bowlGeo = new THREE.ConeGeometry(0.35, 0.2, 16);
      const bowlMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.7 });
      const bowl = new THREE.Mesh(bowlGeo, bowlMat);
      bowl.rotation.x = Math.PI;
      diyaGroup.add(bowl);

      // Flame
      const flameGeo = new THREE.ConeGeometry(0.09, 0.25, 8);
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.y = 0.18;
      diyaGroup.add(flame);

      diyaGroup.position.set(
        (i - 2) * 2.5 + (Math.random() - 0.5),
        -2.5 + Math.sin(i) * 0.4,
        Math.cos(i) * 2
      );
      scene.add(diyaGroup);
      diyas.push(diyaGroup);
    }

    // Parallax mouse variables
    let mouseX = 0;
    let mouseY = 0;
    const handleMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', handleMouseMove);

    // Animation Loop
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      const elapsedTime = clock.getElapsedTime();

      if (!reducedMotion) {
        // Rotate Alpona mandala
        alponaGroup.rotation.z = elapsedTime * 0.08;

        // Floating particles
        const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;

        for (let i = 0; i < particleCount; i++) {
          posArr[i * 3 + 1] -= speeds[i];
          posArr[i * 3] += Math.sin(elapsedTime + i) * 0.003;

          if (posArr[i * 3 + 1] < -6) {
            posArr[i * 3 + 1] = 6;
          }
        }
        posAttr.needsUpdate = true;

        // Diya gentle floating & flame flicker
        diyas.forEach((diya, idx) => {
          diya.position.y += Math.sin(elapsedTime * 2 + idx) * 0.002;
          const flame = diya.children[1];
          if (flame) {
            flame.scale.setScalar(0.9 + Math.sin(elapsedTime * 10 + idx) * 0.15);
          }
        });

        // Parallax camera easing
        camera.position.x += (mouseX * 0.8 - camera.position.x) * 0.04;
        camera.position.y += (-mouseY * 0.5 - camera.position.y) * 0.04;
        camera.lookAt(0, 0, 0);
      }

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    // Resize Handler
    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [reducedMotion]);

  return (
    <section id="hero" className="relative min-h-[90vh] md:min-h-screen flex items-center justify-center overflow-hidden paper-texture">
      {/* 3D WebGL Canvas Layer */}
      {hasWebGL ? (
        <div ref={mountRef} className="absolute inset-0 z-0 pointer-events-none" />
      ) : (
        /* CSS 2D Fallback for Low-End Devices */
        <div className="absolute inset-0 z-0 bg-gradient-to-b from-[#1a0f1d] via-[#2C1810] to-[#FBF3E4] opacity-95">
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full border-4 border-amber-300/30 animate-spin-slow" />
        </div>
      )}

      {/* Decorative Lal-Par Sari Pattern Top Border */}
      <div className="absolute top-0 left-0 right-0 h-4 lal-par-border z-20" />

      {/* Scrapbook Hero Content Overlay */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 text-center py-16">
        {/* Floating Festive Washi Tape & Stamp */}
        <div className="inline-block relative mb-6">
          <div className="washi-tape px-6 py-1.5 text-xs font-bold text-amber-900 tracking-wider uppercase mb-2 shadow-sm">
            ✦ DURGA BARI FAMILY SCRAPBOOK ✦
          </div>
          <div className="absolute -top-4 -right-10 hidden sm:block scrapbook-stamp px-2 py-0.5 text-[10px] bg-red-100/90 font-bold">
            EST. 2018
          </div>
        </div>

        {/* Main Title Durga Bari */}
        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-5xl sm:text-7xl lg:text-8xl font-black font-display text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-100 to-amber-300 drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] tracking-wide mb-3"
        >
          DURGA BARI
        </motion.h1>

        {/* Bengali Script Title */}
        <h2 className="text-3xl sm:text-4xl font-serif-title font-bold text-red-300 mb-6 drop-shadow-md">
          দুর্গা বাড়ি
        </h2>

        {/* Tagline Handwritten Diary Note */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="max-w-2xl mx-auto bg-[#FFFDF5]/90 backdrop-blur-sm border-2 border-[#D97706]/40 p-6 rounded-lg shadow-xl relative transform -rotate-1 mb-10"
        >
          {/* Taped corners */}
          <div className="absolute -top-3 left-6 washi-tape px-4 py-0.5 text-[10px]">PATA 01</div>
          <div className="absolute -bottom-3 right-6 washi-tape-alt px-4 py-0.5 text-[10px]">SMIRITI</div>

          <p className="text-2xl sm:text-3xl font-handwriting text-[#B8252A] font-bold leading-relaxed">
            "{t.heroTagline}"
          </p>
          <p className="text-sm font-semibold text-stone-700 mt-2 tracking-wide uppercase">
            {t.heroSub}
          </p>
        </motion.div>

        {/* CTA Buttons */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="flex flex-wrap items-center justify-center gap-4"
        >
          <button
            onClick={onExploreClick}
            className="group relative inline-flex items-center gap-2 px-8 py-4 bg-[#B8252A] text-white font-bold text-base rounded-md shadow-lg hover:bg-[#961c20] transition-all transform hover:-translate-y-0.5"
          >
            <BookOpen className="w-5 h-5 text-amber-300 group-hover:rotate-12 transition-transform" />
            <span>{t.openScrapbook}</span>
            <Sparkles className="w-4 h-4 text-amber-200" />
          </button>

          <a
            href="#next-festival"
            className="inline-flex items-center gap-2 px-6 py-4 bg-[#FFFDF5] text-[#2C1810] font-bold text-base border-2 border-[#D97706] rounded-md shadow-md hover:bg-[#FEF3C7] transition-all"
          >
            <Compass className="w-5 h-5 text-[#B8252A]" />
            <span>{t.nextFestival}</span>
          </a>
        </motion.div>
      </div>

      {/* Decorative Bottom Wave Divider */}
      <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-[#FBF3E4] to-transparent pointer-events-none" />
    </section>
  );
};
