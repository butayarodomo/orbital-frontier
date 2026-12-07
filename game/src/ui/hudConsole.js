// Floating corner aerospace HUD, route decision telemetry, polar radar, discovery banner & modal routing.

import { MODE_SPACE, MODE_SURFACE, MODE_TITLE, MODE_VICTORY } from '../config.js';
import { DISCOVERY_CATALOG } from '../world/discoveryCodex.js';
import { countRelayLocks } from '../sim/resourceEconomy.js';
import { ROUTE_MODE_BURN, ROUTE_MODE_DRIFT, evaluateRouteOptions, getWorldPayoutMult } from '../sim/routePlanner.js';
import { UPGRADE_DEFS, canAffordUpgrade } from '../sim/upgradeShop.js';
import { renderAtlasModal, renderCodexModal, renderUpgradesModal } from './modalsView.js';
import { renderTacticalRadar } from './tacticalRadar.js';

function el(tag, className, text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
}

export function createHudConsole(actions) {
  const refs = {
    modePill: document.getElementById('mode-pill'),
    resFuel: document.getElementById('res-fuel'),
    resEnergy: document.getElementById('res-energy'),
    resHull: document.getElementById('res-hull'),
    resCargo: document.getElementById('res-cargo'),
    barFuel: document.getElementById('bar-fuel'),
    barEnergy: document.getElementById('bar-energy'),
    barHull: document.getElementById('bar-hull'),
    barCargo: document.getElementById('bar-cargo'),
    resMinerals: document.getElementById('res-minerals'),
    resData: document.getElementById('res-data'),
    resRelays: document.getElementById('res-relays'),
    chipFuel: document.querySelector('[data-res="fuel"]'),
    chipHull: document.querySelector('[data-res="hull"]'),
    upgradeReadyDot: document.getElementById('upgrade-ready-dot'),
    discoveryBanner: document.getElementById('discovery-banner'),
    bannerCat: document.getElementById('banner-cat'),
    bannerReward: document.getElementById('banner-reward'),
    bannerTitle: document.getElementById('banner-title'),
    bannerPerk: document.getElementById('banner-perk'),
    missionDirective: document.getElementById('mission-directive'),
    pipHelios: document.getElementById('pip-helios'),
    pipVesper: document.getElementById('pip-vesper'),
    pipAurelia: document.getElementById('pip-aurelia'),
    pipArchive: document.getElementById('pip-archive'),
    targetName: document.getElementById('target-name'),
    targetClass: document.getElementById('target-class'),
    specYield: document.getElementById('spec-yield'),
    routeOptionsRow: document.getElementById('route-options-row'),
    btnRouteBurn: document.getElementById('btn-route-burn'),
    routeBurnMeta: document.getElementById('route-burn-meta'),
    btnRouteDrift: document.getElementById('btn-route-drift'),
    routeDriftMeta: document.getElementById('route-drift-meta'),
    surfaceSpecsRow: document.getElementById('surface-specs-row'),
    specTemp: document.getElementById('spec-temp'),
    specGrav: document.getElementById('spec-grav'),
    specSites: document.getElementById('spec-sites'),
    specRoute: document.getElementById('spec-route'),
    btnPrimary: document.getElementById('btn-context-primary'),
    btnScan: document.getElementById('btn-context-scan'),
    btnAutopilot: document.getElementById('btn-context-autopilot'),
    btnSynthFuel: document.getElementById('btn-synth-fuel'),
    btnPatchHull: document.getElementById('btn-patch-hull'),
    discoveryFeed: document.getElementById('discovery-feed'),
    logCount: document.getElementById('log-count'),
    radarHeading: document.getElementById('radar-heading'),
    speedReadout: document.getElementById('speed-readout'),
    radarCanvas: document.getElementById('tactical-radar'),
    systemsBadges: document.getElementById('systems-badges'),
    controlHints: document.getElementById('control-hints'),
    cycleReadout: document.getElementById('cycle-readout'),
    worldCallouts: document.getElementById('world-callouts'),
    titleOverlay: document.getElementById('title-overlay'),
    btnStartNew: document.getElementById('btn-start-new'),
    btnResumeSave: document.getElementById('btn-resume-save'),
    modalAtlas: document.getElementById('modal-atlas'),
    atlasGrid: document.getElementById('atlas-grid'),
    modalUpgrades: document.getElementById('modal-upgrades'),
    upgradesGrid: document.getElementById('upgrades-grid'),
    upgradeResSummary: document.getElementById('upgrade-res-summary'),
    modalCodex: document.getElementById('modal-codex'),
    codexGrid: document.getElementById('codex-grid'),
    modalPause: document.getElementById('modal-pause'),
    volumeSlider: document.getElementById('volume-slider'),
    btnMuteToggle: document.getElementById('btn-mute-toggle'),
    btnAudioTop: document.getElementById('btn-audio'),
    modalVictory: document.getElementById('modal-victory'),
    victorySummary: document.getElementById('victory-summary'),
    srStatus: document.getElementById('sr-status'),
  };

  let activeModal = null;
  let lastLogFingerprint = '';
  let lastUpgradesFingerprint = '';
  let lastUpgradesModalFp = '';

  const tagPool = [];
  for (let i = 0; i < 12; i += 1) {
    const tag = el('div', 'world-tag hidden');
    const title = el('div', 'world-tag-title');
    const sub = el('div', 'world-tag-sub');
    tag.append(title, sub);
    refs.worldCallouts.append(tag);
    tagPool.push({ tag, title, sub });
  }

  function closeAllModals() {
    refs.modalAtlas.classList.add('hidden');
    refs.modalUpgrades.classList.add('hidden');
    refs.modalCodex.classList.add('hidden');
    refs.modalPause.classList.add('hidden');
    activeModal = null;
  }

  function openModal(name, stateSnap) {
    if (activeModal === name) {
      closeAllModals();
      return;
    }
    closeAllModals();
    activeModal = name;
    if (name === 'atlas') {
      renderAtlasModal(refs.atlasGrid, stateSnap, actions, closeAllModals);
      refs.modalAtlas.classList.remove('hidden');
    } else if (name === 'upgrades') {
      const refreshUpgrades = () => renderUpgradesModal(refs.upgradesGrid, refs.upgradeResSummary, actions.getSnapshot(), actions, refreshUpgrades);
      refreshUpgrades();
      refs.modalUpgrades.classList.remove('hidden');
    } else if (name === 'codex') {
      renderCodexModal(refs.codexGrid, stateSnap);
      refs.modalCodex.classList.remove('hidden');
    } else if (name === 'pause') {
      refs.modalPause.classList.remove('hidden');
    }
  }

  refs.btnStartNew.addEventListener('click', () => actions.startNew());
  refs.btnResumeSave.addEventListener('click', () => actions.resumeSaved());
  document.getElementById('btn-atlas').addEventListener('click', () => openModal('atlas', actions.getSnapshot()));
  document.getElementById('btn-upgrades').addEventListener('click', () => openModal('upgrades', actions.getSnapshot()));
  document.getElementById('btn-codex').addEventListener('click', () => openModal('codex', actions.getSnapshot()));
  document.getElementById('btn-pause').addEventListener('click', () => openModal('pause', actions.getSnapshot()));
  refs.btnAudioTop.addEventListener('click', () => actions.toggleAudio());
  refs.btnMuteToggle.addEventListener('click', () => actions.toggleAudio());
  refs.volumeSlider.addEventListener('input', (e) => actions.setVolume(Number(e.target.value) / 100));

  document.getElementById('btn-resume-pause').addEventListener('click', closeAllModals);
  document.getElementById('btn-save-now').addEventListener('click', () => actions.saveNow());
  document.getElementById('btn-restart-game').addEventListener('click', () => {
    closeAllModals();
    actions.startNew();
  });
  document.getElementById('btn-victory-continue').addEventListener('click', () => {
    refs.modalVictory.classList.add('hidden');
    actions.continueAfterVictory();
  });
  document.getElementById('btn-victory-restart').addEventListener('click', () => {
    refs.modalVictory.classList.add('hidden');
    actions.startNew();
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', closeAllModals);
  });

  refs.btnRouteBurn.addEventListener('click', () => actions.setRouteMode(ROUTE_MODE_BURN));
  refs.btnRouteDrift.addEventListener('click', () => actions.setRouteMode(ROUTE_MODE_DRIFT));
  refs.btnPrimary.addEventListener('click', () => actions.triggerPrimary());
  refs.btnScan.addEventListener('click', () => actions.triggerScan());
  refs.btnAutopilot.addEventListener('click', () => actions.toggleAutopilot());
  refs.btnSynthFuel.addEventListener('click', () => actions.synthFuel());
  refs.btnPatchHull.addEventListener('click', () => actions.patchHull());

  return {
    isModalOpen: () => Boolean(activeModal),
    activeModalName: () => activeModal,
    closeAllModals,
    openModal,

    setResumeAvailable(flag) {
      refs.btnResumeSave.classList.toggle('hidden', !flag);
    },

    updateAudioButton(muted) {
      refs.btnAudioTop.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
      refs.btnMuteToggle.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
    },

    announce(msg) {
      refs.srStatus.textContent = msg;
    },

    updateWorldCallouts(list) {
      for (let i = 0; i < tagPool.length; i += 1) {
        const slot = tagPool[i];
        const item = list[i];
        if (!item) {
          slot.tag.classList.add('hidden');
          continue;
        }
        slot.tag.classList.remove('hidden');
        slot.tag.style.left = `${Math.round(item.x)}px`;
        slot.tag.style.top = `${Math.round(item.y)}px`;
        slot.tag.style.opacity = String(item.alpha ?? 1);
        slot.tag.style.borderColor = item.color;
        slot.title.textContent = item.title;
        slot.title.style.color = item.color;
        slot.sub.textContent = item.sub || '';
        slot.sub.style.display = item.sub ? 'block' : 'none';
      }
    },

    sync(snap) {
      const { mode, econ, upgrades, log, fx, spaceState, surface, saveStatus } = snap;
      refs.titleOverlay.classList.toggle('hidden', mode !== MODE_TITLE);

      if (mode === MODE_VICTORY) {
        refs.modalVictory.classList.remove('hidden');
        refs.victorySummary.textContent = `All 3 First Light Relays synchronized and the Core Nexus restored in ${econ.cycles.toFixed(1)} cycles with ${log.entries.length}/16 scientific discoveries logged.`;
      } else {
        refs.modalVictory.classList.add('hidden');
      }

      const locks = countRelayLocks(econ);
      refs.modePill.textContent =
        mode === MODE_SURFACE && surface
          ? `SURFACE · ${surface.planetName}`
          : 'DEEP SPACE · CYGNUS-PRIME';

      refs.resFuel.textContent = `${Math.round(econ.fuel)}/${econ.maxFuel}`;
      refs.resEnergy.textContent = `${Math.round(econ.energy)}/${econ.maxEnergy}`;
      refs.resHull.textContent = `${Math.round(econ.hull)}/${econ.maxHull}`;
      refs.resCargo.textContent = `${Math.round(econ.cargo)}/${econ.maxCargo} t`;
      refs.barFuel.style.width = `${Math.min(100, (econ.fuel / Math.max(1, econ.maxFuel)) * 100)}%`;
      refs.barEnergy.style.width = `${Math.min(100, (econ.energy / Math.max(1, econ.maxEnergy)) * 100)}%`;
      refs.barHull.style.width = `${Math.min(100, (econ.hull / Math.max(1, econ.maxHull)) * 100)}%`;
      refs.barCargo.style.width = `${Math.min(100, (econ.cargo / Math.max(1, econ.maxCargo)) * 100)}%`;
      refs.resMinerals.textContent = String(Math.round(econ.minerals));
      refs.resData.textContent = String(Math.round(econ.data));
      refs.resRelays.textContent = `${locks}/3`;

      refs.chipFuel?.classList.toggle('warn', econ.fuel < 22);
      refs.chipHull?.classList.toggle('warn', econ.hull < 35);

      const hasAffordableUpg = UPGRADE_DEFS.some((u) => canAffordUpgrade(econ, upgrades, u.id));
      refs.upgradeReadyDot?.classList.toggle('hidden', !hasAffordableUpg);

      // Top-center Discovery Milestone Banner
      if (fx?.banner) {
        refs.discoveryBanner.classList.remove('hidden');
        refs.discoveryBanner.style.borderColor = fx.banner.color;
        refs.bannerCat.textContent = fx.banner.category;
        refs.bannerCat.style.color = fx.banner.color;
        refs.bannerReward.textContent = fx.banner.rewardText;
        refs.bannerTitle.textContent = fx.banner.title;
        refs.bannerPerk.textContent = fx.banner.perkLabel ? `NEXT MOVE: ${fx.banner.perkLabel.replace(/^PERK:\s*/i, '')}` : fx.banner.summary;
      } else {
        refs.discoveryBanner.classList.add('hidden');
      }

      refs.pipHelios.classList.toggle('active', Boolean(econ.relayLocks['helios-4']));
      refs.pipVesper.classList.toggle('active', Boolean(econ.relayLocks['vesper-9']));
      refs.pipAurelia.classList.toggle('active', Boolean(econ.relayLocks.aurelia));
      refs.pipArchive.classList.toggle('active', locks >= 3 || econ.archiveRestored);

      if (mode === MODE_SURFACE && surface) {
        const pDef = spaceState.planets.find((p) => p.id === surface.planetId);
        const mult = getWorldPayoutMult(surface.planetId);
        refs.targetName.textContent = surface.planetName;
        refs.targetClass.textContent = pDef?.subtitle ?? 'Planetary Biome';
        refs.specYield.textContent = `${mult.toFixed(1)}x YIELD`;
        refs.routeOptionsRow.classList.add('hidden');
        refs.surfaceSpecsRow.classList.remove('hidden');
        refs.specTemp.textContent = pDef?.temperature ?? '-';
        refs.specGrav.textContent = pDef?.gravity ?? '-';
        const collected = surface.nodes.filter((n) => n.collected).length;
        refs.specSites.textContent = `${collected}/${surface.nodes.length}`;
        const distLZ = Math.round(Math.hypot(surface.lander.x - surface.rover.x, surface.lander.y - surface.rover.y));
        refs.specRoute.textContent = `${distLZ} m`;

        refs.missionDirective.textContent = surface.rover.nearNodeId
          ? 'Target in laser range — hold [E] to excavate & log discovery.'
          : `Drive M.A.R.V. to beacon (${collected}/${surface.nodes.length} sites) or return to LZ Lander.`;
        refs.btnPrimary.textContent = surface.rover.nearNodeId
          ? 'EXCAVATE [E]'
          : surface.rover.nearLander
            ? 'BOARD & REFINE [E]'
            : 'RETURN ORBIT';
        refs.btnPrimary.disabled = false;
        refs.btnScan.textContent = 'SCAN [F]';
        refs.btnAutopilot.textContent = 'TO LANDER';

        refs.radarHeading.textContent = 'SURFACE RADAR';
        refs.speedReadout.textContent = `${Math.round(surface.rover.speed)} m/s`;
        refs.controlHints.textContent = 'WASD/Arrows: Drive M.A.R.V. · F: Spectrograph · E: Excavate / Ascend · SPACE: Brake · Drag: Yaw · U: Upgrades';
      } else {
        const target = spaceState.planets.find((p) => p.id === spaceState.selectedId)
          ?? spaceState.anomalies.find((a) => a.id === spaceState.selectedId)
          ?? spaceState.planets[0];
        const plan = evaluateRouteOptions(spaceState.ship, target, econ, upgrades, spaceState.planets);
        refs.targetName.textContent = target.name;
        refs.targetClass.textContent = `${target.classification ?? target.kind} · ${plan.distGm} Gm`;
        refs.specYield.textContent = `${plan.payoutMult.toFixed(1)}x YIELD`;

        refs.routeOptionsRow.classList.remove('hidden');
        refs.surfaceSpecsRow.classList.add('hidden');
        refs.btnRouteBurn.classList.toggle('active', spaceState.routeMode === ROUTE_MODE_BURN);
        refs.btnRouteDrift.classList.toggle('active', spaceState.routeMode === ROUTE_MODE_DRIFT);
        const burnReturn = plan.burnReturnMargin >= 0 ? `RET +${plan.burnReturnMargin}F` : `LOW FUEL`;
        const driftReturn = plan.driftReturnMargin >= 0 ? `RET +${plan.driftReturnMargin}F` : `LOW FUEL`;
        refs.routeBurnMeta.textContent = `-${plan.burnFuel}F · ${plan.burnCycles}C (${burnReturn})`;
        refs.routeDriftMeta.textContent = `-${plan.driftFuel}F · ${plan.driftCycles}C (${driftReturn})`;

        if (econ.archiveRestored) {
          refs.missionDirective.textContent = 'Core Nexus restored! Survey outer Nyx-17 vaults (2.5x) or deep-space relics.';
        } else if (locks >= 3) {
          refs.missionDirective.textContent = '3/3 Relays Locked! Fly to The Silent Archive & awaken Core Nexus.';
        } else {
          refs.missionDirective.textContent = `Relays (${locks}/3) · Skim corona (175-350 Gm) for free fuel${plan.slingshotEnRoute ? ' · Slingshot en route!' : '.'}`;
        }

        const inOrbit = spaceState.ship.orbitCandidateId;
        const nearAnom = spaceState.ship.nearestAnomalyId;
        if (inOrbit) {
          const orbPlanet = spaceState.planets.find((p) => p.id === inOrbit);
          const lockedByRelays = orbPlanet.requiresLocks > locks;
          const lockedByHull = orbPlanet.requiresShieldLevel > (upgrades.hull ?? 0);
          refs.btnPrimary.textContent = lockedByRelays
            ? `LOCKED (${locks}/3)`
            : lockedByHull
              ? 'NEEDS HULL MK-I'
              : `LAND ${orbPlanet.name} [E]`;
          refs.btnPrimary.disabled = lockedByRelays || lockedByHull;
        } else if (nearAnom) {
          refs.btnPrimary.textContent = 'SALVAGE [E]';
          refs.btnPrimary.disabled = false;
        } else {
          refs.btnPrimary.textContent = 'ENTER ORBIT [E]';
          refs.btnPrimary.disabled = true;
        }
        refs.btnScan.textContent = 'SCAN [F]';
        refs.btnAutopilot.textContent = spaceState.autopilotActive ? 'STOP AUTO' : 'AUTOPILOT';

        refs.radarHeading.textContent = 'STAR CHART [M]';
        const modeTag = spaceState.ship.overdrive ? 'OVR' : spaceState.routeMode === ROUTE_MODE_DRIFT ? 'DRIFT' : 'BURN';
        refs.speedReadout.textContent = `${Math.round(spaceState.ship.speed)} u/s · ${modeTag}`;
        refs.controlHints.textContent = 'WASD/Arrows: Thrust · SPACE: Overdrive · F: Scan Pulse · E: Land/Salvage · G: Drift/Burn · Drag: Orbit';
      }

      refs.btnSynthFuel.disabled = econ.minerals < 6 || econ.energy < 22 || econ.fuel >= econ.maxFuel;
      refs.btnPatchHull.disabled = econ.minerals < 8 || econ.energy < 15 || econ.hull >= econ.maxHull;
      refs.cycleReadout.textContent = `CYCLE ${econ.cycles.toFixed(1)} · ${saveStatus}`;

      renderTacticalRadar(refs.radarCanvas, snap);

      const logFp = `${log.entries.length}:${log.entries[0]?.id ?? ''}`;
      if (logFp !== lastLogFingerprint) {
        lastLogFingerprint = logFp;
        refs.logCount.textContent = `${log.entries.length} / ${Object.keys(DISCOVERY_CATALOG).length}`;
        refs.discoveryFeed.innerHTML = '';
        if (log.entries.length === 0) {
          const empty = el('div', 'log-card');
          empty.append(el('div', 'log-title', 'Scanner Array Standby'));
          empty.append(el('p', 'log-summary', 'Emit Interferometer Pulse [F] or land M.A.R.V. Pathfinder on Helios-4, Vesper-9, or Aurelia.'));
          refs.discoveryFeed.append(empty);
        } else {
          for (const item of log.entries.slice(0, 3)) {
            const cls = item.category === 'FIRST LIGHT RELAY' || item.category === 'ARCHIVE' ? 'relay' : item.category === 'BIO' ? 'bio' : '';
            const card = el('div', `log-card ${cls}`);
            const top = el('div', 'log-card-top');
            top.append(el('span', 'log-badge', item.category));
            top.append(el('span', 'log-cycle', `CYC ${item.cycle.toFixed(1)}`));
            card.append(top);
            card.append(el('div', 'log-title', item.title));
            if (item.perkLabel) card.append(el('div', 'log-perk', `NEXT MOVE: ${item.perkLabel.replace(/^PERK:\s*/i, '')}`));
            card.append(el('div', 'log-reward', item.rewardText));
            refs.discoveryFeed.append(card);
          }
        }
      }

      const upgFp = Object.values(upgrades).join(',');
      if (upgFp !== lastUpgradesFingerprint) {
        lastUpgradesFingerprint = upgFp;
        refs.systemsBadges.innerHTML = '';
        const labels = [
          ['ENG', upgrades.thruster],
          ['TNK', upgrades.fuelTank],
          ['SCN', upgrades.scanner],
          ['SHD', upgrades.hull],
          ['RVR', upgrades.roverDrive],
          ['CRG', upgrades.cargoBay],
          ['DRL', upgrades.drillRig],
        ];
        for (const [k, v] of labels) {
          refs.systemsBadges.append(el('span', `sys-pill ${v > 0 ? 'upgraded' : ''}`, `${k}${v}`));
        }
      }

      if (activeModal === 'upgrades') {
        const modalFp = `${upgFp}:${Math.round(econ.minerals)}:${Math.round(econ.data)}`;
        if (modalFp !== lastUpgradesModalFp) {
          lastUpgradesModalFp = modalFp;
          renderUpgradesModal(refs.upgradesGrid, refs.upgradeResSummary, snap, actions, () => {});
        }
      } else {
        lastUpgradesModalFp = '';
      }
    },
  };
}
