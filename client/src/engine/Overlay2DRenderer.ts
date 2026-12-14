import { petPosition } from './ProceduralMap';
import { HUB_STATIONS } from '../../../shared/zones';
import { PROFESSION_MAP } from '../../../shared/professions';
import { getSystemCheatConfig } from '../../../shared/systemCheats';
import { getDayPhase, normalizeWorldMinutes } from '../../../shared/timeSystem';
import { drawMinimap, type RenderSnapshot } from './Renderer';

export type Project3DFn = (
  wx: number,
  wyHeight: number,
  wz: number
) => { x: number; y: number; visible: boolean };

function drawNameplateBar(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  label: string,
  hpRatio: number | null,
  barColor: string,
  textColor = '#efe9de',
  width = 58
) {
  ctx.save();
  ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  const textY = sy - (hpRatio !== null ? 8 : 0);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(10, 9, 8, 0.92)';
  ctx.strokeText(label, sx, textY);
  ctx.fillStyle = textColor;
  ctx.fillText(label, sx, textY);

  if (hpRatio !== null) {
    const r = Math.max(0, Math.min(1, hpRatio));
    const bx = sx - width / 2;
    const by = sy - 5;
    ctx.fillStyle = 'rgba(14, 13, 11, 0.9)';
    ctx.strokeStyle = 'rgba(239, 233, 222, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx - 1, by - 1, width + 2, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    if (r > 0) {
      ctx.fillStyle = barColor;
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(3, width * r), 5, 2.5);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function renderOverlay2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  snap: RenderSnapshot,
  project: Project3DFn
): void {
  const now = Date.now();
  ctx.clearRect(0, 0, w, h);

  // Subtle Stardew-style atmospheric edge vignette (dawn/sunset glow, deep night, late drowsy pulse, low-HP alert)
  const worldMin = normalizeWorldMinutes(snap.smoothWorldTimeMinutes ?? snap.char.survival?.worldTimeMinutes);
  const phase = getDayPhase(worldMin);
  const duskAlpha =
    worldMin >= 1080 && worldMin < 1200
      ? ((worldMin - 1080) / 120) * 0.24
      : worldMin >= 360 && worldMin < 430
        ? (1 - (worldMin - 360) / 70) * 0.14
        : 0;
  const nightAlpha = worldMin >= 1200 ? Math.min(0.42, 0.18 + ((worldMin - 1200) / 360) * 0.24) : 0;
  const hpRatio = snap.char.hp / Math.max(1, snap.derived.maxHp);
  if (duskAlpha > 0.01 || nightAlpha > 0.01 || hpRatio < 0.25) {
    ctx.save();
    const outerR = Math.hypot(w, h) * 0.56;
    const g = ctx.createRadialGradient(w / 2, h / 2, outerR * 0.5, w / 2, h / 2, outerR);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    if (hpRatio < 0.25) {
      const pulse = 0.18 + Math.sin(now * 0.01) * 0.08;
      g.addColorStop(1, `rgba(229, 72, 77, ${pulse.toFixed(3)})`);
    } else if (nightAlpha > 0.01) {
      const drowsy = phase.isLate ? 0.04 + Math.sin(now * 0.004) * 0.03 : 0;
      g.addColorStop(1, `rgba(10, 16, 36, ${(nightAlpha + drowsy).toFixed(3)})`);
    } else {
      g.addColorStop(1, `rgba(217, 119, 6, ${duskAlpha.toFixed(3)})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  const inScreen = (p: { x: number; y: number; visible: boolean }, pad = 80) =>
    p.visible && p.x >= -pad && p.x <= w + pad && p.y >= -pad && p.y <= h + pad;

  for (const pet of snap.layout.pets ?? []) {
    if (Math.hypot(pet.x-snap.playerX,pet.y-snap.playerY)>185) continue;
    const pos=petPosition(pet,Date.now());
    const p=project(pos.x,28,pos.y);
    if (inScreen(p)) drawNameplateBar(ctx,p.x,p.y,pet.name,null,'#f5c68a','#fff3d6');
  }

  // 1. Nearby Hub / Settlement / Portal Labels (limit range to prevent crowding)
  if (snap.zone === 'hub') {
    for (const st of HUB_STATIONS) {
      if (st.id === 'dummy') continue;
      if (Math.hypot(st.x - snap.playerX, st.y - snap.playerY) > 440) continue;
      const p = project(st.x, 58, st.y);
      if (!inScreen(p)) continue;
      drawNameplateBar(ctx, p.x, p.y, `${st.icon} ${st.label}`, null, st.color, '#efe9de');
    }
  } else if (snap.layout.settlements) {
    for (const stl of snap.layout.settlements) {
      if (Math.hypot(stl.x - snap.playerX, stl.y - snap.playerY) < 950) {
        const p = project(stl.x, 66, stl.y);
        if (inScreen(p)) {
          const prefix =
            stl.tier === 'capital' ? '[Đại Thành]' : stl.tier === 'town' ? '[Thị Trấn]' : '[Tiền Đồn]';
          drawNameplateBar(ctx, p.x, p.y, `${prefix} ${stl.name}`, null, stl.accentColor, '#fde68a');
        }
        for (const sub of stl.stations) {
          if (Math.hypot(sub.x - snap.playerX, sub.y - snap.playerY) > 520) continue;
          const sp = project(sub.x, 48, sub.y);
          if (inScreen(sp)) {
            drawNameplateBar(ctx, sp.x, sp.y, `${sub.icon} ${sub.label}`, null, sub.color, '#f8fafc');
          }
        }
      }
    }
  }

  if (snap.layout.worldPortals) {
    for (const wp of snap.layout.worldPortals) {
      if (Math.hypot(wp.x - snap.playerX, wp.y - snap.playerY) > 650) continue;
      const p = project(wp.x, 68, wp.y);
      if (inScreen(p)) {
        drawNameplateBar(ctx, p.x, p.y, `${wp.icon} ${wp.label}`, null, wp.color, '#e0f2fe');
      }
    }
  }

  if (snap.layout.exitPortal) {
    const ep = snap.layout.exitPortal;
    if (Math.hypot(ep.x - snap.playerX, ep.y - snap.playerY) <= 750) {
      const p = project(ep.x, 68, ep.y);
      if (inScreen(p)) {
        drawNameplateBar(ctx, p.x, p.y, `🌀 ${ep.label}`, null, '#c084fc', '#f3e8ff');
      }
    }
  }

  // 2. Wild Resource Nodes nearby
  if (snap.layout.resourceNodes) {
    for (const rn of snap.layout.resourceNodes) {
      if (rn.respawnAt > now) continue;
      if (Math.hypot(rn.x - snap.playerX, rn.y - snap.playerY) > 460) continue;
      const p = project(rn.x, 30, rn.y);
      if (inScreen(p)) {
        drawNameplateBar(ctx, p.x, p.y, `${rn.icon} ${rn.label}`, null, rn.color, '#e2e8f0');
      }
    }
  }

  // 3. Treasure & Daily Relic Event & Player Cities & Tombstones
  if (snap.char.activeTreasureMarker && snap.char.activeTreasureMarker.zone === snap.zone) {
    const tm = snap.char.activeTreasureMarker;
    if (Math.hypot(tm.x - snap.playerX, tm.y - snap.playerY) < 950) {
      const p = project(tm.x, 42, tm.y);
      if (inScreen(p)) {
        drawNameplateBar(ctx, p.x, p.y, `⛏️ ${tm.label} [F]`, null, '#fde047', '#fde047');
      }
    }
  }

  if (snap.worldEvent && !snap.worldEvent.claimedByCharId && snap.worldEvent.zone === snap.zone) {
    const ev = snap.worldEvent;
    if (Math.hypot(ev.x - snap.playerX, ev.y - snap.playerY) < 1100) {
      const p = project(ev.x, 54, ev.y);
      if (inScreen(p)) {
        drawNameplateBar(
          ctx,
          p.x,
          p.y,
          `✨ [${ev.relicRank}] ${ev.relicName} [F]`,
          null,
          ev.relicColor || '#fde047',
          '#fde047'
        );
      }
    }
  }

  if (snap.worldCities) {
    for (const c of snap.worldCities) {
      if (c.isAutonomous || c.zone !== snap.zone) continue;
      if (Math.hypot(c.x - snap.playerX, c.y - snap.playerY) > 950) continue;
      const p = project(c.x, 72, c.y);
      if (inScreen(p)) {
        drawNameplateBar(ctx, p.x, p.y, `🏰 ${c.name} (${c.ownerName})`, null, '#facc15', '#fef08a');
      }
    }
  }

  if (snap.worldTombstones) {
    for (const tb of snap.worldTombstones) {
      if (tb.zone !== snap.zone) continue;
      if (Math.hypot(tb.x - snap.playerX, tb.y - snap.playerY) > 520) continue;
      const p = project(tb.x, 34, tb.y);
      if (inScreen(p)) {
        drawNameplateBar(ctx, p.x, p.y, `🪦 ${tb.charName} [F]`, null, '#cbd5e1', '#e2e8f0');
      }
    }
  }

  // 4. World Boss
  if (snap.worldBoss && snap.worldBoss.active && snap.worldBoss.zone === snap.zone) {
    const wb = snap.worldBoss;
    const p = project(wb.x, 152, wb.y);
    if (inScreen(p)) {
      const appraised = Boolean(snap.appraisedMonsterUids?.has(wb.id));
      drawNameplateBar(
        ctx,
        p.x,
        p.y,
        appraised ? `👁 🐉 [${wb.rank}] ${wb.name}` : `🐉 ${wb.name}`,
        wb.hp / Math.max(1, wb.maxHp),
        '#f43f5e',
        '#fda4af',
        120
      );
    }
  }

  // 5. Caravan
  if (snap.caravanPos) {
    const cv = snap.caravanPos;
    const p = project(cv.x, 42, cv.y);
    if (inScreen(p)) {
      drawNameplateBar(
        ctx,
        p.x,
        p.y,
        `🚚 Xe Tiêu → ${cv.targetName}`,
        cv.hp / Math.max(1, cv.maxHp),
        '#4cc38a',
        '#fef08a',
        86
      );
    }
  }

  // 6. Monsters & Bosses
  for (const m of snap.monsters) {
    if (Math.hypot(m.x - snap.playerX, m.y - snap.playerY) > 1050) continue;
    const hOffset = m.isDummy ? 48 : m.isBoss ? m.radius * 3.9 : m.radius * 2.9;
    const p = project(m.x, hOffset, m.y);
    if (!inScreen(p)) continue;
    const appraised = Boolean(snap.appraisedMonsterUids?.has(m.uid));
    if (!m.isDummy && !m.isBoss && !m.isElite && !appraised && m.hp >= m.maxHp) {
      continue;
    }
    const title = m.isDummy
      ? m.name
      : appraised
        ? `👁 ${m.isBoss ? '👑 ' : m.isElite ? '★ ' : ''}[${m.rank}] ${m.name} Lv.${m.level}`
        : `${m.isBoss ? '👑 ' : ''}${m.name}`;
    drawNameplateBar(
      ctx,
      p.x,
      p.y,
      title,
      m.hp / Math.max(1, m.maxHp),
      m.isBoss ? '#f59e0b' : appraised && m.isElite ? '#c084fc' : '#e5484d',
      m.isBoss ? '#fde68a' : appraised ? '#7dd3fc' : '#efe9de',
      m.isBoss ? 92 : 54
    );
  }

  // 7. Allies & Pets
  for (const a of snap.allies) {
    const p = project(a.x, 38, a.y);
    if (!inScreen(p)) continue;
    drawNameplateBar(
      ctx,
      p.x,
      p.y,
      a.name,
      a.hp / Math.max(1, a.maxHp),
      '#4cc38a',
      '#bbf7d0',
      48
    );
  }

  // 8. Online Players & PvP Opponents
  for (const peer of snap.onlinePlayers) {
    if (peer.charId === snap.char.id || peer.zone !== snap.zone) continue;
    if (Math.hypot(peer.x - snap.playerX, peer.y - snap.playerY) > 1100) continue;
    const p = project(peer.x, 48, peer.y);
    if (!inScreen(p)) continue;
    const firstProf = peer.unlockedProfessions?.[0];
    const profBadge = firstProf ? `${PROFESSION_MAP[firstProf]?.icon ?? ''} ` : '';
    drawNameplateBar(ctx, p.x, p.y, `${profBadge}${peer.name} (Lv.${peer.level})`, null, peer.cloakColor || '#38bdf8', '#bae6fd');
  }

  if (snap.shadowOpponent) {
    const op = snap.shadowOpponent;
    const p = project(op.x, 48, op.y);
    if (inScreen(p)) {
      drawNameplateBar(ctx, p.x, p.y, `⚔️ ${op.name}`, op.hp / Math.max(1, op.maxHp), '#f43f5e', '#fecdd3', 72);
    }
  }
  if (snap.liveOpponent) {
    const op = snap.liveOpponent;
    const p = project(op.x, 48, op.y);
    if (inScreen(p)) {
      drawNameplateBar(ctx, p.x, p.y, `⚔️ ${op.name}`, op.hp / Math.max(1, op.maxHp), '#f43f5e', '#fecdd3', 72);
    }
  }

  // 9. Local Player HP nameplate & Sleep Cheat Zzz indicator
  {
    const p = project(snap.playerX, 48, snap.playerY);
    if (inScreen(p)) {
      drawNameplateBar(
        ctx,
        p.x,
        p.y,
        snap.char.name,
        snap.char.hp / Math.max(1, snap.derived.maxHp),
        '#4cc38a',
        '#efe9de',
        62
      );
      if (snap.char.systemState?.isSleeping) {
        const cheat = getSystemCheatConfig(snap.char.systemId);
        const bob = Math.sin(now * 0.005) * 4;
        const sleepLabel =
          cheat.archetype === 'sleep_level' ? '🛌 Zzz HACK NẰM NGỦ (+EXP/s)' : '🛌 Zzz ĐANG NGHỈ NGƠI';
        ctx.save();
        ctx.font = '800 11px "Be Vietnam Pro", sans-serif';
        const tw = ctx.measureText(sleepLabel).width + 16;
        const bx = p.x - tw / 2;
        const by = p.y - 38 + bob;
        ctx.fillStyle = cheat.archetype === 'sleep_level' ? 'rgba(30, 27, 18, 0.92)' : 'rgba(18, 24, 38, 0.92)';
        ctx.strokeStyle = cheat.archetype === 'sleep_level' ? '#d4a853' : '#7dd3fc';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 20, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = cheat.archetype === 'sleep_level' ? '#fde68a' : '#bae6fd';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sleepLabel, p.x, by + 10);
        ctx.restore();
      }
      if (snap.manualAction) {
        const ma = snap.manualAction;
        const barW = 132;
        const barH = 16;
        const bx = p.x - barW / 2;
        const by = p.y - 54;
        ctx.save();
        ctx.fillStyle = 'rgba(18, 16, 14, 0.94)';
        ctx.strokeStyle = '#4cc38a';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, barH, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(76, 195, 138, 0.85)';
        ctx.beginPath();
        ctx.roundRect(bx + 2, by + 2, Math.max(4, (barW - 4) * Math.max(0, Math.min(1, ma.progress01))), barH - 4, 3);
        ctx.fill();
        ctx.font = '700 10px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = '#f5f2eb';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.round(ma.progress01 * 100)}% (${ma.remainingSec.toFixed(1)}s)`, p.x, by + barH / 2);
        ctx.restore();
      }
    }
  }

  // 9b. Active Campfire Ground Glow Marker
  if (snap.campfire && snap.campfire.remainingSec > 0) {
    const cf = snap.campfire;
    const cp = project(cf.x, 8, cf.y);
    if (inScreen(cp)) {
      ctx.save();
      const pulse = 1 + Math.sin(now * 0.008) * 0.12;
      const g = ctx.createRadialGradient(cp.x, cp.y, 4, cp.x, cp.y, 38 * pulse);
      g.addColorStop(0, 'rgba(255, 184, 77, 0.72)');
      g.addColorStop(0.55, 'rgba(249, 115, 22, 0.3)');
      g.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 38 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = 'rgba(12, 10, 9, 0.9)';
      ctx.lineWidth = 3;
      const label = `Lửa trại (${Math.ceil(cf.remainingSec)}s)`;
      ctx.strokeText(label, cp.x, cp.y - 18);
      ctx.fillText(label, cp.x, cp.y - 18);
      ctx.restore();
    }
  }

  // 10. Floating Combat Texts
  for (const t of snap.texts) {
    const progress = 1 - t.life / Math.max(0.05, t.maxLife);
    const p = project(t.x, 38 + progress * 28, t.y);
    if (!inScreen(p)) continue;
    const isBig = t.text.includes('!') || t.text.includes('BẠO') || t.text.includes('HACK');
    const popScale = isBig && progress < 0.25 ? 1.2 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, t.life / Math.max(0.05, t.maxLife)));
    ctx.font = `800 ${Math.round(t.size * popScale)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = isBig ? 3.5 : 2.8;
    ctx.strokeStyle = 'rgba(10, 9, 8, 0.94)';
    ctx.strokeText(t.text, p.x, p.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, p.x, p.y);
    ctx.restore();
  }

  // 11. Skill Aim Cast Label Pill
  if (snap.aimPreview) {
    const ap = snap.aimPreview;
    const p = project(
      ap.shape === 'aoe_self' ? ap.originX : ap.targetX,
      36,
      ap.shape === 'aoe_self' ? ap.originY : ap.targetY
    );
    if (inScreen(p)) {
      ctx.save();
      ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      const txt = ap.canCast ? `🎯 ${ap.label} (Thả để tung)` : `⏳ ${ap.reason ?? 'Chưa sẵn sàng'}`;
      const tw = ctx.measureText(txt).width + 18;
      const px = Math.max(16, Math.min(w - tw - 16, p.x - tw / 2));
      const py = Math.max(60, Math.min(h - 140, p.y - 34));
      ctx.fillStyle = 'rgba(18, 17, 15, 0.88)';
      ctx.strokeStyle = ap.canCast ? ap.color : '#f43f5e';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(px, py, tw, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ap.canCast ? '#efe9de' : '#fda4af';
      ctx.fillText(txt, px + tw / 2, py + 14);
      ctx.restore();
    }
  }

  // 12. Nearby [E] Interaction Prompt
  if (snap.nearbyPrompt) {
    ctx.save();
    ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
    const tw = ctx.measureText(snap.nearbyPrompt).width + 26;
    const bx = w / 2 - tw / 2;
    const by = h - 144;
    ctx.fillStyle = 'rgba(18, 17, 15, 0.9)';
    ctx.strokeStyle = '#d4a853';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#efe9de';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(snap.nearbyPrompt, w / 2, by + 15);
    ctx.restore();
  }

  // 13. Directional Quest Waypoint
  if (snap.questWaypoint) {
    const wp = snap.questWaypoint;
    const dx = wp.x - snap.playerX;
    const dz = wp.y - snap.playerY;
    const distPx = Math.hypot(dx, dz);
    if (distPx >= 90) {
      const angle = Math.atan2(dz, dx);
      const distMeters = Math.round(distPx / 18);
      const proj = project(wp.x, 36, wp.y);
      const padX = 96;
      const padTop = 104;
      const padBottom = 158;
      const onScreen =
        proj.visible && proj.x >= padX && proj.x <= w - padX && proj.y >= padTop && proj.y <= h - padBottom;

      let ax = proj.x;
      let ay = proj.y - 26;
      if (!onScreen) {
        const cx = w / 2;
        const cy = h / 2;
        // Fallback direction vector aligned with camera looking -Z
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);
        const vx = proj.visible ? proj.x - cx : dirX * 500;
        const vy = proj.visible ? proj.y - cy : dirY * 500;
        const rx = vx !== 0 ? (vx > 0 ? w - padX - cx : padX - cx) / vx : Infinity;
        const ry = vy !== 0 ? (vy > 0 ? h - padBottom - cy : padTop - cy) / vy : Infinity;
        const scale = Math.min(Math.abs(rx), Math.abs(ry), 1);
        ax = cx + vx * scale;
        ay = cy + vy * scale;
      }

      if (w >= 768 && ax > w - 185 && ay > h - 195) {
        ay = Math.min(ay, h - 200);
      }

      ctx.save();
      const pulse = 1 + Math.sin(now * 0.006) * 0.08;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = wp.color;
      ctx.strokeStyle = 'rgba(18, 17, 15, 0.92)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-7, -8);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const labelText = `${wp.label} · ${distMeters}m`;
      ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
      const tw = ctx.measureText(labelText).width + 16;
      const lx = Math.max(12, Math.min(w - tw - 12, ax - tw / 2));
      const ly = ay > h - 180 ? ay - 32 : ay + 16;
      ctx.fillStyle = 'rgba(18, 17, 15, 0.9)';
      ctx.strokeStyle = wp.color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(lx, ly, tw, 22, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#efe9de';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, lx + tw / 2, ly + 11);
      ctx.restore();
    }
  }

  // 14. Existing Minimap
  drawMinimap(ctx, w, h, snap);
}
