import Phaser from 'phaser';

export function generateArenaTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('ship-interceptor')) return;

  // 1. Starter Interceptor (sleek cyan wings)
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x0e7490, 1);
    g.fillTriangle(24, 6, 46, 38, 2, 38);
    g.fillStyle(0x22d3ee, 1);
    g.fillTriangle(24, 2, 35, 36, 13, 36);
    g.lineStyle(2, 0xf8fafc, 0.9);
    g.strokeTriangle(24, 2, 35, 36, 13, 36);
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(24, 21, 5);
    g.fillStyle(0xfacc15, 1);
    g.fillTriangle(19, 38, 29, 38, 24, 46);
    g.generateTexture('ship-interceptor', 48, 48);
    g.destroy();
  }

  // 2. Tank Cruiser (broad violet-gold hull)
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x5b21b6, 1);
    g.fillRect(6, 18, 40, 20);
    g.fillStyle(0xa78bfa, 1);
    g.fillTriangle(26, 4, 46, 34, 6, 34);
    g.lineStyle(2, 0xfacc15, 0.95);
    g.strokeTriangle(26, 4, 46, 34, 6, 34);
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(26, 22, 6);
    g.fillStyle(0x22d3ee, 1);
    g.fillRect(14, 38, 8, 8);
    g.fillRect(30, 38, 8, 8);
    g.generateTexture('ship-cruiser', 52, 52);
    g.destroy();
  }

  // 3. Speed Comet (razor-fast orange-gold delta dart)
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xc2410c, 1);
    g.fillTriangle(24, 2, 44, 40, 4, 40);
    g.fillStyle(0xfb923c, 1);
    g.fillTriangle(24, 1, 34, 34, 14, 34);
    g.lineStyle(2, 0xfef08a, 0.95);
    g.strokeTriangle(24, 1, 34, 34, 14, 34);
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(24, 20, 4);
    g.fillStyle(0xfef08a, 1);
    g.fillTriangle(18, 38, 30, 38, 24, 47);
    g.generateTexture('ship-comet', 48, 48);
    g.destroy();
  }

  // 4. Mech Carrier (emerald-cyan twin-bay drone carrier)
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x065f46, 1);
    g.fillRect(4, 14, 14, 26);
    g.fillRect(34, 14, 14, 26);
    g.fillStyle(0x34d399, 1);
    g.fillTriangle(26, 4, 44, 36, 8, 36);
    g.lineStyle(2, 0x38bdf8, 0.95);
    g.strokeTriangle(26, 4, 44, 36, 8, 36);
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(26, 22, 6);
    g.fillStyle(0x38bdf8, 1);
    g.fillCircle(11, 24, 3);
    g.fillCircle(41, 24, 3);
    g.generateTexture('ship-carrier', 52, 52);
    g.destroy();
  }

  // 5. Scout Drone
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xfb7185, 1);
    g.fillTriangle(16, 30, 30, 6, 2, 6);
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(16, 14, 4);
    g.fillStyle(0xfacc15, 1);
    g.fillCircle(16, 14, 2);
    g.generateTexture('enemy-drone', 32, 32);
    g.destroy();
  }

  // 6. Drift Asteroid
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x475569, 1);
    g.fillCircle(20, 20, 17);
    g.lineStyle(2, 0xfbbf24, 0.85);
    g.strokeCircle(20, 20, 16);
    g.fillStyle(0x334155, 1);
    g.fillCircle(14, 15, 4);
    g.fillCircle(25, 23, 5);
    g.generateTexture('enemy-asteroid', 40, 40);
    g.destroy();
  }

  // 7. Pulse Saucer
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x7c3aed, 1);
    g.fillEllipse(20, 20, 34, 18);
    g.fillStyle(0x22d3ee, 1);
    g.fillCircle(20, 16, 7);
    g.lineStyle(2, 0xf472b6, 0.9);
    g.strokeEllipse(20, 20, 34, 18);
    g.generateTexture('enemy-shooter', 40, 40);
    g.destroy();
  }

  // 8a. Galaxy 1 Boss: Asteroid Dreadnought
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x78350f, 1);
    g.fillRect(10, 16, 76, 46);
    g.fillStyle(0xf59e0b, 1);
    g.fillTriangle(48, 88, 92, 24, 4, 24);
    g.lineStyle(3, 0xfef08a, 0.95);
    g.strokeTriangle(48, 88, 92, 24, 4, 24);
    g.fillStyle(0xfb7185, 1);
    g.fillCircle(48, 42, 14);
    g.fillStyle(0xfef08a, 1);
    g.fillCircle(48, 42, 6);
    g.generateTexture('enemy-boss-asteroid', 96, 92);
    g.destroy();
  }

  // 8b. Galaxy 2 Boss: Nebula Leviathan
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x4c1d95, 1);
    g.fillTriangle(48, 86, 92, 24, 4, 24);
    g.fillStyle(0x9333ea, 1);
    g.fillRect(18, 16, 60, 40);
    g.lineStyle(3, 0x22d3ee, 0.95);
    g.strokeTriangle(48, 86, 92, 24, 4, 24);
    g.fillStyle(0xf472b6, 1);
    g.fillCircle(48, 42, 13);
    g.fillStyle(0x67e8f9, 1);
    g.fillCircle(48, 42, 6);
    g.generateTexture('enemy-boss-nebula', 96, 92);
    g.destroy();
  }

  // 8c. Galaxy 3 Boss: Prism Overlord
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x0e7490, 1);
    g.fillTriangle(48, 6, 92, 46, 48, 88);
    g.fillTriangle(48, 6, 4, 46, 48, 88);
    g.fillStyle(0x22d3ee, 1);
    g.fillTriangle(48, 14, 78, 46, 48, 78);
    g.fillTriangle(48, 14, 18, 46, 48, 78);
    g.lineStyle(3, 0xc084fc, 0.95);
    g.strokeTriangle(48, 14, 78, 46, 18, 46);
    g.fillStyle(0xfef08a, 1);
    g.fillCircle(48, 46, 10);
    g.generateTexture('enemy-boss-crystal', 96, 92);
    g.destroy();
  }

  // 9. Player plasma bolt
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x22d3ee, 1);
    g.fillRect(3, 1, 6, 16);
    g.fillStyle(0xf8fafc, 1);
    g.fillRect(5, 2, 2, 12);
    g.generateTexture('bolt-plasma', 12, 18);
    g.destroy();
  }

  // 10. Evolved Hyperion Beam bolt
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xfacc15, 0.95);
    g.fillRect(2, 0, 14, 26);
    g.fillStyle(0x22d3ee, 1);
    g.fillRect(5, 1, 8, 24);
    g.fillStyle(0xf8fafc, 1);
    g.fillRect(8, 2, 2, 22);
    g.generateTexture('bolt-hyperion', 18, 26);
    g.destroy();
  }

  // 11. Frost Beam bolt
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x38bdf8, 0.95);
    g.fillTriangle(8, 0, 15, 10, 8, 20);
    g.fillTriangle(8, 0, 1, 10, 8, 20);
    g.fillStyle(0xe0f2fe, 1);
    g.fillCircle(8, 10, 3);
    g.generateTexture('bolt-frost', 16, 20);
    g.destroy();
  }

  // 12. Star Missile
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xfb923c, 1);
    g.fillTriangle(8, 1, 14, 15, 2, 15);
    g.fillStyle(0xfef08a, 1);
    g.fillCircle(8, 14, 3);
    g.generateTexture('bolt-missile', 16, 18);
    g.destroy();
  }

  // 13. Enemy pulse bolt
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xfb7185, 1);
    g.fillCircle(7, 7, 6);
    g.fillStyle(0xfef08a, 1);
    g.fillCircle(7, 7, 3);
    g.generateTexture('bolt-enemy', 14, 14);
    g.destroy();
  }

  // 14. Orbiting Shield Drone orb
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0x38bdf8, 0.95);
    g.fillCircle(9, 9, 8);
    g.fillStyle(0xf8fafc, 1);
    g.fillCircle(9, 9, 4);
    g.generateTexture('orb-drone', 18, 18);
    g.destroy();
  }

  // 15. Golden XP Star Gem
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xfacc15, 1);
    g.fillTriangle(8, 1, 14, 12, 2, 12);
    g.fillTriangle(8, 15, 14, 4, 2, 4);
    g.fillStyle(0xfef9c3, 1);
    g.fillCircle(8, 8, 3);
    g.generateTexture('gem-xp', 16, 16);
    g.destroy();
  }

  // 16. Particle dot
  {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 4);
    g.generateTexture('particle-dot', 8, 8);
    g.destroy();
  }
}
