// Expedition console HUD & modal drawers controller (strictly uses safe DOM APIs).

import { MODE_SPACE, MODE_SURFACE, MODE_TITLE, MODE_VICTORY } from './config.js';
import { DISCOVERY_CATALOG } from './discoveryCodex.js';
import { countRelayLocks } from './resourceEconomy.js';
import { UPGRADE_DEFS, canAffordUpgrade, getUpgradeCost } from './upgradeShop.js';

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
    resMinerals: document.getElementById('res-minerals'),
    resData: document.getElementById('res-data'),
    resRelays: document.getElementById('res-relays'),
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

  function announce(msg) {
    refs.srStatus.textContent = msg;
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
      renderAtlasModal(stateSnap);
      refs.modalAtlas.classList.remove('hidden');
    } else if (name === 'upgrades') {
      renderUpgradesModal(stateSnap);
      refs.modalUpgrades.classList.remove('hidden');
    } else if (name === 'codex') {
      renderCodexModal(stateSnap);
      refs.modalCodex.classList.remove('hidden');
    } else if (name === 'pause') {
      refs.modalPause.classList.remove('hidden');
    }
  }

  function renderAtlasModal(snap) {
    const { spaceState, econ } = snap;
    const locks = countRelayLocks(econ);
    refs.atlasGrid.innerHTML = '';

    for (const p of spaceState.planets) {
      const locked = p.requiresLocks > locks;
      const card = el('div', `modal-item-card ${locked ? 'locked' : p.visited ? 'unlocked' : ''}`);
      const top = el('div', 'item-title-row');
      top.append(el('span', 'item-title', p.name));
      top.append(el('span', 'item-tag', locked ? `LOCKED (${locks}/${p.requiresLocks})` : p.classification));
      card.append(top);
      card.append(el('p', 'item-desc', p.subtitle));
      card.append(el('div', 'item-meta', `TEMP ${p.temperature} · GRAV ${p.gravity} · SITES ${p.collectedSites}/${p.totalSites}`));
      card.append(el('div', 'item-meta', `RESOURCES: ${p.resources.join(', ')}`));

      const btn = el('button', 'action-btn primary', snap.mode === MODE_SPACE ? 'PLOT COURSE & ENGAGE' : 'SELECT DESTINATION');
      btn.type = 'button';
      btn.disabled = locked;
      btn.addEventListener('click', () => {
        actions.selectAndEngage(p.id);
        closeAllModals();
      });
      card.append(btn);
      refs.atlasGrid.append(card);
    }

    for (const a of spaceState.anomalies) {
      const card = el('div', `modal-item-card ${a.salvaged ? 'unlocked' : ''}`);
      const top = el('div', 'item-title-row');
      top.append(el('span', 'item-title', a.name));
      top.append(el('span', 'item-tag', a.salvaged ? 'SALVAGED' : a.kind));
      card.append(top);
      card.append(el('div', 'item-meta', `ORBIT ${a.orbitRadius} Gm · +${a.rewardMinerals} MIN · +${a.rewardData} DATA`));
      const btn = el('button', 'action-btn', 'PLOT COURSE');
      btn.type = 'button';
      btn.addEventListener('click', () => {
        actions.selectAndEngage(a.id);
        closeAllModals();
      });
      card.append(btn);
      refs.atlasGrid.append(card);
    }
  }

  function renderUpgradesModal(snap) {
    const { econ, upgrades } = snap;
    refs.upgradeResSummary.textContent = `MINERALS ${econ.minerals} · DATA ${econ.data} · HULL ${Math.round(econ.hull)}/${econ.maxHull}`;
    refs.upgradesGrid.innerHTML = '';

    for (const def of UPGRADE_DEFS) {
      const lvl = upgrades[def.id] ?? 0;
      const cost = getUpgradeCost(def.id, lvl);
      const affordable = canAffordUpgrade(econ, upgrades, def.id);
      const card = el('div', `modal-item-card ${lvl >= def.maxLevel ? 'unlocked' : ''}`);
      const top = el('div', 'item-title-row');
      top.append(el('span', 'item-title', def.name));
      top.append(el('span', 'item-tag', `MK ${lvl}/${def.maxLevel}`));
      card.append(top);
      card.append(el('p', 'item-desc', def.description));
      card.append(el('div', 'item-meta', def.effectLabel(Math.max(1, lvl))));
      if (cost) {
        const btn = el(
          'button',
          `action-btn ${affordable ? 'primary' : ''}`,
          `INSTALL MK-${lvl + 1} (${cost.minerals} MIN · ${cost.data} DATA)`,
        );
        btn.type = 'button';
        btn.disabled = !affordable;
        btn.addEventListener('click', () => {
          actions.buyUpgrade(def.id);
        });
        card.append(btn);
      } else {
        const maxed = el('button', 'action-btn', 'MAX SPECIFICATION INSTALLED');
        maxed.type = 'button';
        maxed.disabled = true;
        card.append(maxed);
      }
      refs.upgradesGrid.append(card);
    }
  }

  function renderCodexModal(snap) {
    const { log } = snap;
    refs.codexGrid.innerHTML = '';
    for (const item of Object.values(DISCOVERY_CATALOG)) {
      const found = log.discoveredIds.has(item.id);
      const card = el('div', `modal-item-card ${found ? 'unlocked' : 'locked'}`);
      const top = el('div', 'item-title-row');
      top.append(el('span', 'item-title', found ? item.title : 'ENCRYPTED SIGNAL SIGNATURE'));
      top.append(el('span', 'item-tag', found ? item.category : item.location));
      card.append(top);
      card.append(el('p', 'item-desc', found ? item.summary : `Explore ${item.location} with scanner & rover to decode this record.`));
      card.append(el('div', 'item-meta', found ? `${item.location} · ${item.rewardText}` : 'STATUS: UNDISCOVERED'));
      refs.codexGrid.append(card);
    }
  }

  function updateDiscoveryFeed(log) {
    const totalCount = Object.keys(DISCOVERY_CATALOG).length;
    refs.logCount.textContent = `${log.entries.length} / ${totalCount}`;
    const fp = `${log.entries.length}:${log.entries[0]?.id ?? ''}`;
    if (fp === lastLogFingerprint) return;
    lastLogFingerprint = fp;

    refs.discoveryFeed.innerHTML = '';
    if (log.entries.length === 0) {
      const seedCard = el('div', 'log-card');
      const top = el('div', 'log-card-top');
      top.append(el('span', 'log-badge', 'SIGNAL BRIEFING'));
      top.append(el('span', 'log-cycle', 'CYC 0.0'));
      seedCard.append(top);
      seedCard.append(el('div', 'log-title', 'First Light Carrier Detected'));
      seedCard.append(el('p', 'log-summary', 'Triangulate three ancient planetary relays on Helios-4, Vesper-9, and Aurelia to break the phase veil around The Silent Archive.'));
      refs.discoveryFeed.append(seedCard);
      return;
    }

    for (const entry of log.entries.slice(0, 7)) {
      const cls = entry.category.includes('RELAY') || entry.category === 'ARCHIVE' ? 'relay' : entry.category === 'BIO' ? 'bio' : '';
      const card = el('div', `log-card ${cls}`);
      const top = el('div', 'log-card-top');
      top.append(el('span', 'log-badge', entry.category));
      top.append(el('span', 'log-cycle', `CYC ${entry.cycle.toFixed(1)}`));
      card.append(top);
      card.append(el('div', 'log-title', entry.title));
      card.append(el('p', 'log-summary', entry.summary));
      card.append(el('div', 'log-reward', entry.rewardText));
      refs.discoveryFeed.append(card);
    }
  }

  function updateSystemsBadges(upgrades) {
    const fp = JSON.stringify(upgrades);
    if (fp === lastUpgradesFingerprint) return;
    lastUpgradesFingerprint = fp;

    refs.systemsBadges.innerHTML = '';
    const map = [
      ['thruster', 'ENG'],
      ['fuelTank', 'TNK'],
      ['scanner', 'SCN'],
      ['hull', 'SHD'],
      ['roverDrive', 'RVR'],
      ['cargoBay', 'CRG'],
      ['drillRig', 'DRL'],
    ];
    for (const [k, label] of map) {
      const lvl = upgrades[k] ?? 0;
      const pill = el('span', `sys-pill ${lvl > 0 ? 'upgraded' : ''}`, `${label} ${lvl}`);
      refs.systemsBadges.append(pill);
    }
  }

  function update(snap) {
    const { mode, econ, upgrades, log, spaceState, currentSurface, routeInfo, saveStatusText, hasSave } = snap;
    const locks = countRelayLocks(econ);

    refs.titleOverlay.classList.toggle('hidden', mode !== MODE_TITLE);
    refs.modalVictory.classList.toggle('hidden', mode !== MODE_VICTORY);
    refs.btnResumeSave.classList.toggle('hidden', !hasSave);

    if (mode === MODE_VICTORY) {
      refs.victorySummary.textContent = `First Light Beacon awakened in ${econ.cycles.toFixed(1)} cycles with ${log.entries.length}/16 scientific records recovered, ${econ.minerals} refined minerals, and ${econ.data} archived data.`;
    }

    refs.modePill.textContent =
      mode === MODE_SURFACE && currentSurface
        ? `SURFACE · ${currentSurface.planetName}`
        : mode === MODE_VICTORY
          ? 'FIRST LIGHT RESTORED'
          : 'DEEP SPACE · CYGNUS-PRIME';

    refs.resFuel.textContent = `${Math.round(econ.fuel)}/${econ.maxFuel}`;
    refs.resEnergy.textContent = `${Math.round(econ.energy)}/${econ.maxEnergy}`;
    refs.resHull.textContent = `${Math.round(econ.hull)}/${econ.maxHull}`;
    refs.resCargo.textContent = `${Math.round(econ.cargo)}/${econ.maxCargo} t`;
    refs.resMinerals.textContent = String(Math.round(econ.minerals));
    refs.resData.textContent = String(Math.round(econ.data));
    refs.resRelays.textContent = `${locks}/3`;

    refs.resFuel.parentElement.classList.toggle('warn', econ.fuel < 22);
    refs.resHull.parentElement.classList.toggle('warn', econ.hull < 35);

    refs.pipHelios.classList.toggle('active', Boolean(econ.relayLocks['helios-4']));
    refs.pipVesper.classList.toggle('active', Boolean(econ.relayLocks['vesper-9']));
    refs.pipAurelia.classList.toggle('active', Boolean(econ.relayLocks.aurelia));
    refs.pipArchive.classList.toggle('active', locks >= 3 || econ.archiveRestored);

    if (econ.archiveRestored) {
      refs.missionDirective.textContent = 'First Light Core Nexus restored! Continue surveying remaining frontier sites or complete your Codex.';
    } else if (locks >= 3) {
      refs.missionDirective.textContent = '3/3 Relays Locked! Fly to The Silent Archive in the outer sector, land M.A.R.V., and awaken the Core Nexus.';
    } else {
      refs.missionDirective.textContent = `Triangulate First Light Relays (${locks}/3 active) on Helios-4, Vesper-9, and Aurelia to unlock The Silent Archive.`;
    }

    if (mode === MODE_SURFACE && currentSurface) {
      const planetDef = spaceState.planets.find((p) => p.id === currentSurface.planetId);
      const rover = currentSurface.rover;
      const nearNode = rover.nearNodeId ? currentSurface.nodes.find((n) => n.id === rover.nearNodeId) : null;
      const remaining = currentSurface.nodes.filter((n) => !n.collected).length;

      refs.targetHeading.textContent = 'SURFACE EXPEDITION';
      refs.targetName.textContent = currentSurface.planetName;
      refs.targetClass.textContent = currentSurface.planetSubtitle;
      refs.specTemp.textContent = planetDef?.temperature ?? '—';
      refs.specGrav.textContent = planetDef?.gravity ?? '—';
      refs.specAtmo.textContent = planetDef?.atmosphere.split('·')[0].trim() ?? '—';
      refs.specHazard.textContent = planetDef?.hazardLevel.split('(')[0].trim() ?? '—';
      refs.specSites.textContent = `${currentSurface.nodes.length - remaining} / ${currentSurface.nodes.length}`;
      refs.specRoute.textContent = nearNode ? nearNode.name.slice(0, 14) : rover.nearLander ? 'AT LANDER' : `${Math.round(Math.hypot(rover.x - currentSurface.lander.x, rover.y - currentSurface.lander.y))} m LZ`;

      refs.btnPrimary.textContent = nearNode
        ? nearNode.isNexus ? 'AWAKEN NEXUS [E]' : nearNode.isRelay ? 'LOCK RELAY [E]' : 'EXCAVATE [E]'
        : rover.nearLander
          ? 'RETURN TO ORBIT [E]'
          : 'RETURN TO ORBIT';
      refs.btnPrimary.disabled = false;
      refs.btnAutopilot.textContent = 'RE-CENTER ON LANDER';
      refs.btnAutopilot.disabled = false;
      refs.controlHints.textContent = 'WASD / ARROWS: Drive Rover · F: Spectrograph Scan · E: Excavate / Return to Orbit · SPACE: Brake · U: Upgrades';
    } else {
      const selectedPlanet = spaceState.planets.find((p) => p.id === spaceState.selectedId);
      const selectedAnomaly = spaceState.anomalies.find((a) => a.id === spaceState.selectedId);
      const target = selectedPlanet ?? selectedAnomaly ?? spaceState.planets[0];
      refs.targetHeading.textContent = 'SELECTED DESTINATION';
      refs.targetName.textContent = target.name;
      refs.targetClass.textContent = target.classification ?? target.kind;
      refs.specTemp.textContent = target.temperature ?? 'Vacuum';
      refs.specGrav.textContent = target.gravity ?? '0.00 g';
      refs.specAtmo.textContent = target.atmosphere ? target.atmosphere.split('·')[0].trim() : 'None';
      refs.specHazard.textContent = target.hazardLevel ? target.hazardLevel.split('(')[0].trim() : 'Debris';
      refs.specSites.textContent = selectedPlanet ? `${selectedPlanet.collectedSites} / ${selectedPlanet.totalSites}` : selectedAnomaly?.salvaged ? 'SALVAGED' : '1 SITE';
      refs.specRoute.textContent = routeInfo ? `${routeInfo.dist} Gm (${routeInfo.fuelEst}F)` : '—';

      const orbitPlanet = spaceState.ship.orbitCandidateId
        ? spaceState.planets.find((p) => p.id === spaceState.ship.orbitCandidateId)
        : null;
      const canLand = orbitPlanet && orbitPlanet.requiresLocks <= locks;
      refs.btnPrimary.textContent = orbitPlanet
        ? orbitPlanet.requiresLocks > locks
          ? `LOCKED (${locks}/3)`
          : `LAND ON ${orbitPlanet.name} [E]`
        : 'ENTER PLANET ORBIT TO LAND';
      refs.btnPrimary.disabled = !canLand;
      refs.btnAutopilot.textContent = spaceState.autopilotActive ? 'AUTOPILOT ENGAGED' : 'ENGAGE COURSE';
      refs.btnAutopilot.disabled = false;
      refs.controlHints.textContent = 'WASD / ARROWS: Thrust · SPACE: Overdrive · F: Scan Pulse · E: Land / Salvage · CLICK: Plot Course';
    }

    refs.btnSynthFuel.disabled = econ.minerals < 6 || econ.energy < 22 || econ.fuel >= econ.maxFuel;
    refs.btnPatchHull.disabled = econ.minerals < 8 || econ.energy < 15 || econ.hull >= econ.maxHull;
    refs.cycleReadout.textContent = `CYCLE ${econ.cycles.toFixed(1)} · ${saveStatusText}`;

    updateDiscoveryFeed(log);
    updateSystemsBadges(upgrades);

    if (activeModal === 'upgrades') {
      const mfp = `${Math.round(econ.minerals)}:${Math.round(econ.data)}:${Math.round(econ.hull)}:${JSON.stringify(upgrades)}`;
      if (mfp !== lastUpgradesModalFp) {
        lastUpgradesModalFp = mfp;
        renderUpgradesModal(snap);
      }
    } else {
      lastUpgradesModalFp = '';
    }
  }

  // Bind UI click handlers
  refs.btnStartNew.addEventListener('click', () => actions.startNew());
  refs.btnResumeSave.addEventListener('click', () => actions.resumeSave());
  document.getElementById('btn-atlas').addEventListener('click', () => actions.toggleModal('atlas'));
  document.getElementById('btn-upgrades').addEventListener('click', () => actions.toggleModal('upgrades'));
  document.getElementById('btn-open-upgrades-side').addEventListener('click', () => actions.toggleModal('upgrades'));
  document.getElementById('btn-codex').addEventListener('click', () => actions.toggleModal('codex'));
  document.getElementById('btn-pause').addEventListener('click', () => actions.toggleModal('pause'));
  refs.btnAudioTop.addEventListener('click', () => actions.toggleMute());
  refs.btnMuteToggle.addEventListener('click', () => actions.toggleMute());

  refs.volumeSlider.addEventListener('input', (e) => {
    actions.setVolume(Number(e.target.value) / 100);
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeAllModals());
  });

  refs.btnPrimary.addEventListener('click', () => actions.primaryContextAction());
  refs.btnScan.addEventListener('click', () => actions.scanAction());
  refs.btnAutopilot.addEventListener('click', () => actions.autopilotAction());
  refs.btnSynthFuel.addEventListener('click', () => actions.synthFuel());
  refs.btnPatchHull.addEventListener('click', () => actions.patchHull());
  document.getElementById('btn-resume-pause').addEventListener('click', () => closeAllModals());
  document.getElementById('btn-save-now').addEventListener('click', () => actions.saveNow());
  document.getElementById('btn-restart-game').addEventListener('click', () => {
    closeAllModals();
    actions.startNew();
  });
  document.getElementById('btn-victory-continue').addEventListener('click', () => actions.continueAfterVictory());
  document.getElementById('btn-victory-restart').addEventListener('click', () => actions.startNew());

  return {
    update,
    openModal,
    closeAllModals,
    getActiveModal: () => activeModal,
    syncAudioLabels: (muted, vol) => {
      refs.btnAudioTop.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
      refs.btnMuteToggle.textContent = muted ? 'MUTED' : 'SOUND ON';
      refs.volumeSlider.value = String(Math.round(vol * 100));
    },
    announce,
  };
}
