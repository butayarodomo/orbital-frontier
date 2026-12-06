// Perimeter expedition console HUD, proportional meter bars, modal routing & pooled 3D->2D world callout tags.

import { MODE_SPACE, MODE_SURFACE, MODE_TITLE, MODE_VICTORY } from '../config.js';
import { DISCOVERY_CATALOG } from '../world/discoveryCodex.js';
import { countRelayLocks } from '../sim/resourceEconomy.js';
import { renderAtlasModal, renderCodexModal, renderUpgradesModal } from './modalsView.js';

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
    missionDirective: document.getElementById('mission-directive'),
    pipHelios: document.getElementById('pip-helios'),
    pipVesper: document.getElementById('pip-vesper'),
    pipAurelia: document.getElementById('pip-aurelia'),
    pipArchive: document.getElementById('pip-archive'),
    targetHeading: document.getElementById('target-heading'),
    targetName: document.getElementById('target-name'),
    targetClass: document.getElementById('target-class'),
    specTemp: document.getElementById('spec-temp'),
    specGrav: document.getElementById('spec-grav'),
    specAtmo: document.getElementById('spec-atmo'),
    specHazard: document.getElementById('spec-hazard'),
    specSites: document.getElementById('spec-sites'),
    specRoute: document.getElementById('spec-route'),
    btnPrimary: document.getElementById('btn-context-primary'),
    btnScan: document.getElementById('btn-context-scan'),
    btnAutopilot: document.getElementById('btn-context-autopilot'),
    btnSynthFuel: document.getElementById('btn-synth-fuel'),
    btnPatchHull: document.getElementById('btn-patch-hull'),
    discoveryFeed: document.getElementById('discovery-feed'),
    logCount: document.getElementById('log-count'),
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

  // Pool of projected 3D->2D world callout elements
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
  document.getElementById('btn-open-upgrades-side').addEventListener('click', () => openModal('upgrades', actions.getSnapshot()));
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
      const { mode, econ, upgrades, log, spaceState, surface, saveStatus } = snap;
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

      refs.pipHelios.classList.toggle('active', Boolean(econ.relayLocks['helios-4']));
      refs.pipVesper.classList.toggle('active', Boolean(econ.relayLocks['vesper-9']));
      refs.pipAurelia.classList.toggle('active', Boolean(econ.relayLocks.aurelia));
      refs.pipArchive.classList.toggle('active', locks >= 3 || econ.archiveRestored);

      if (econ.archiveRestored) {
        refs.missionDirective.textContent = 'First Light Core Nexus restored! Continue surveying deep Cygnus-Prime or enter Nyx-17 vaults.';
      } else if (locks >= 3) {
        refs.missionDirective.textContent = '3/3 Relays Locked! Fly to The Silent Archive in the outer sector, land M.A.R.V., and awaken Core Nexus.';
      } else {
        refs.missionDirective.textContent = `Triangulate First Light Relays (${locks}/3) on Helios-4, Vesper-9, and Aurelia to unlock The Silent Archive.`;
      }

      if (mode === MODE_SURFACE && surface) {
        const pDef = spaceState.planets.find((p) => p.id === surface.planetId);
        refs.targetHeading.textContent = 'SURFACE SURVEY';
        refs.targetName.textContent = surface.planetName;
        refs.targetClass.textContent = pDef?.subtitle ?? 'Planetary Biome';
        refs.specTemp.textContent = pDef?.temperature ?? '-';
        refs.specGrav.textContent = pDef?.gravity ?? '-';
        refs.specAtmo.textContent = pDef?.atmosphere ?? '-';
        refs.specHazard.textContent = pDef?.hazardLevel.split(' ')[0] ?? '-';
        const collected = surface.nodes.filter((n) => n.collected).length;
        refs.specSites.textContent = `${collected} / ${surface.nodes.length}`;
        const distLZ = Math.round(Math.hypot(surface.lander.x - surface.rover.x, surface.lander.y - surface.rover.y));
        refs.specRoute.textContent = `${distLZ} m LZ`;

        refs.btnPrimary.textContent = surface.rover.nearNodeId
          ? 'EXCAVATE / LOCK [E]'
          : surface.rover.nearLander
            ? 'BOARD & REFINE [E]'
            : 'RETURN TO ORBIT';
        refs.btnPrimary.disabled = false;
        refs.btnScan.textContent = 'SPECTROGRAPH [F]';
        refs.btnAutopilot.textContent = 'RE-CENTER LANDER';
        refs.controlHints.textContent = 'WASD/Arrows: Drive M.A.R.V. · F: Spectrograph · E: Excavate / Ascend · SPACE: Brake · U: Upgrades';
      } else {
        const target = spaceState.planets.find((p) => p.id === spaceState.selectedId)
          ?? spaceState.anomalies.find((a) => a.id === spaceState.selectedId)
          ?? spaceState.planets[0];
        const dist = Math.round(Math.hypot(target.x - spaceState.ship.x, target.y - spaceState.ship.y));
        const estFuel = Math.max(1, Math.round(dist * 0.036));
        refs.targetHeading.textContent = 'SELECTED WORLD';
        refs.targetName.textContent = target.name;
        refs.targetClass.textContent = target.classification ?? target.kind;
        refs.specTemp.textContent = target.temperature ?? '-270°C';
        refs.specGrav.textContent = target.gravity ?? '0.0 g';
        refs.specAtmo.textContent = target.atmosphere ?? 'Vacuum';
        refs.specHazard.textContent = target.hazardLevel ? target.hazardLevel.split(' ')[0] : 'Signal';
        refs.specSites.textContent = target.totalSites ? `${target.collectedSites} / ${target.totalSites}` : target.salvaged ? 'SALVAGED' : 'ACTIVE';
        refs.specRoute.textContent = `${dist} Gm (-${estFuel}F)`;

        const inOrbit = spaceState.ship.orbitCandidateId;
        const nearAnom = spaceState.ship.nearestAnomalyId;
        if (inOrbit) {
          const orbPlanet = spaceState.planets.find((p) => p.id === inOrbit);
          const lockedByRelays = orbPlanet.requiresLocks > locks;
          const lockedByHull = orbPlanet.requiresShieldLevel > (upgrades.hull ?? 0);
          refs.btnPrimary.textContent = lockedByRelays
            ? `LOCKED (${locks}/3 RELAYS)`
            : lockedByHull
              ? 'NEEDS HULL MK-I'
              : `LAND ${orbPlanet.name} [E]`;
          refs.btnPrimary.disabled = lockedByRelays || lockedByHull;
        } else if (nearAnom) {
          refs.btnPrimary.textContent = 'SALVAGE SIGNAL [E]';
          refs.btnPrimary.disabled = false;
        } else {
          refs.btnPrimary.textContent = 'ENTER ORBIT TO LAND';
          refs.btnPrimary.disabled = true;
        }
        refs.btnScan.textContent = 'PULSE SCAN [F]';
        refs.btnAutopilot.textContent = spaceState.autopilotActive ? 'CANCEL AUTOPILOT' : 'AUTOPILOT ROUTE';
        refs.controlHints.textContent = 'WASD/Arrows: Thrust · SPACE: Overdrive · F: Scan Pulse · E: Land/Salvage · Drag: Orbit · Wheel: Zoom';
      }

      refs.btnSynthFuel.disabled = econ.minerals < 6 || econ.energy < 22 || econ.fuel >= econ.maxFuel;
      refs.btnPatchHull.disabled = econ.minerals < 8 || econ.energy < 15 || econ.hull >= econ.maxHull;
      refs.cycleReadout.textContent = `CYCLE ${econ.cycles.toFixed(1)} · ${saveStatus}`;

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
            if (item.perkLabel) card.append(el('div', 'log-perk', item.perkLabel));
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
          refs.systemsBadges.append(el('span', `sys-pill ${v > 0 ? 'upgraded' : ''}`, `${k} ${v}`));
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
