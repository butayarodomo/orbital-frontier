// Interactive modal drawers: Stellar Atlas (with payout mult & fuel estimates), Upgrade Bay & Discovery Codex.

import { MODE_SPACE } from '../config.js';
import { DISCOVERY_CATALOG } from '../world/discoveryCodex.js';
import { countRelayLocks } from '../sim/resourceEconomy.js';
import { evaluateRouteOptions, getWorldPayoutMult } from '../sim/routePlanner.js';
import { UPGRADE_DEFS, canAffordUpgrade, getUpgradeCost } from '../sim/upgradeShop.js';

function el(tag, className, text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
}

export function renderAtlasModal(atlasGrid, snap, actions, closeFn) {
  const { spaceState, econ, upgrades } = snap;
  const locks = countRelayLocks(econ);
  atlasGrid.innerHTML = '';

  for (const p of spaceState.planets) {
    const locked = p.requiresLocks > locks;
    const plan = evaluateRouteOptions(spaceState.ship, p, econ, upgrades, spaceState.planets);
    const mult = getWorldPayoutMult(p.id);
    const card = el('div', `modal-item-card ${locked ? 'locked' : p.visited ? 'unlocked' : ''}`);
    const top = el('div', 'item-title-row');
    top.append(el('span', 'item-title', `${p.name} (${mult.toFixed(1)}x)`));
    top.append(el('span', 'item-tag', locked ? `LOCKED (${locks}/${p.requiresLocks})` : p.classification));
    card.append(top);
    card.append(el('p', 'item-desc', p.subtitle));
    card.append(el('div', 'item-meta', `DIST ${plan.distGm} Gm · DRIFT -${plan.driftFuel}F / BURN -${plan.burnFuel}F · SITES ${p.collectedSites}/${p.totalSites}`));
    card.append(el('div', 'item-meta', `TEMP ${p.temperature} · RESOURCES: ${p.resources.join(', ')}`));

    const btn = el('button', 'action-btn primary', snap.mode === MODE_SPACE ? 'PLOT COURSE & ENGAGE' : 'SELECT DESTINATION');
    btn.type = 'button';
    btn.disabled = locked;
    btn.addEventListener('click', () => {
      actions.selectAndEngage(p.id);
      closeFn();
    });
    card.append(btn);
    atlasGrid.append(card);
  }

  for (const a of spaceState.anomalies) {
    const card = el('div', `modal-item-card ${a.salvaged ? 'unlocked' : ''}`);
    const top = el('div', 'item-title-row');
    top.append(el('span', 'item-title', a.name));
    top.append(el('span', 'item-tag', a.salvaged ? 'SALVAGED' : a.kind));
    card.append(top);
    card.append(el('div', 'item-meta', `ORBIT ${a.orbitRadius} Gm · +${a.rewardMinerals} MIN · +${a.rewardData} DATA · +${a.rewardFuel} FUEL`));
    const btn = el('button', 'action-btn', 'PLOT COURSE');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      actions.selectAndEngage(a.id);
      closeFn();
    });
    card.append(btn);
    atlasGrid.append(card);
  }
}

export function renderUpgradesModal(upgradesGrid, summaryEl, snap, actions, refreshFn) {
  const { econ, upgrades } = snap;
  summaryEl.textContent = `MINERALS ${Math.round(econ.minerals)} · DATA ${Math.round(econ.data)} · HULL ${Math.round(econ.hull)}/${econ.maxHull}`;
  upgradesGrid.innerHTML = '';

  for (const def of UPGRADE_DEFS) {
    const lvl = upgrades[def.id] ?? 0;
    const cost = getUpgradeCost(def.id, lvl);
    const affordable = canAffordUpgrade(econ, upgrades, def.id);
    const card = el('div', `modal-item-card ${lvl >= def.maxLevel ? 'unlocked' : ''}`);
    const top = el('div', 'item-title-row');
    top.append(el('span', 'item-title', `${def.name} (Mk-${lvl})`));
    top.append(el('span', 'item-tag', def.category));
    card.append(top);

    const pips = el('div', 'tier-pips');
    for (let i = 0; i < def.maxLevel; i += 1) {
      pips.append(el('span', `tier-pip ${i < lvl ? 'filled' : ''}`));
    }
    card.append(pips);

    card.append(el('p', 'item-desc', def.description));
    card.append(el('div', 'item-meta', lvl > 0 ? def.effectLabel(lvl) : def.effectLabel(1)));

    const btn = el(
      'button',
      `action-btn ${affordable ? 'primary' : ''}`,
      cost ? `INSTALL MK-${lvl + 1} (${cost.minerals} MIN · ${cost.data} DATA)` : 'MAX TIER INSTALLED',
    );
    btn.type = 'button';
    btn.disabled = !affordable;
    btn.addEventListener('click', () => {
      actions.purchaseUpgrade(def.id);
      refreshFn();
    });
    card.append(btn);
    upgradesGrid.append(card);
  }
}

export function renderCodexModal(codexGrid, snap) {
  const { log } = snap;
  codexGrid.innerHTML = '';
  for (const entry of Object.values(DISCOVERY_CATALOG)) {
    const found = log.discoveredIds.has(entry.id);
    const card = el('div', `modal-item-card ${found ? 'unlocked' : 'locked'}`);
    const top = el('div', 'item-title-row');
    top.append(el('span', 'item-title', found ? entry.title : 'UNANALYZED SIGNAL'));
    top.append(el('span', 'item-tag', entry.category));
    card.append(top);
    card.append(el('div', 'item-meta', found ? `${entry.location} · NEXT MOVE: ${entry.perkLabel.replace(/^PERK:\s*/i, '')}` : `${entry.location} · EXPLORE TO SCAN`));
    card.append(el('p', 'item-desc', found ? entry.summary : 'Scan planetary horizons and drive M.A.R.V. Pathfinder near anomalies to log findings.'));
    codexGrid.append(card);
  }
}
