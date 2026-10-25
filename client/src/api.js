// Cliente da API REST. Sem estado global: cada acao devolve o personagem
// completo atualizado, e a tela substitui o estado (decisao: REST simples,
// sem realtime/websocket).
const BASE = '/api';

async function req(method, url, body) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(BASE + url, opts);
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = new Error((data && data.error) || `Erro ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  listCharacters: () => req('GET', '/characters'),
  getCharacter: (id) => req('GET', `/characters/${id}`),
  getSpellCatalog: (klass) => req('GET', `/spell-catalog?klass=${encodeURIComponent(klass)}`),

  setHp: (id, patch) => req('PATCH', `/characters/${id}/hp`, patch),
  setDeathSaves: (id, patch) => req('PATCH', `/characters/${id}/death-saves`, patch),
  setInspiration: (id, val) => req('PATCH', `/characters/${id}/inspiration`, { inspiration: val }),
  setCoins: (id, patch) => req('PATCH', `/characters/${id}/coins`, patch),
  setAbility: (id, code, score) => req('PATCH', `/characters/${id}/abilities/${code}`, { score }),
  setAlignment: (id, alignment) => req('PATCH', `/characters/${id}/alignment`, { alignment }),

  addItem: (id, item) => req('POST', `/characters/${id}/items`, item),
  updateItem: (id, itemId, patch) => req('PATCH', `/characters/${id}/items/${itemId}`, patch),
  deleteItem: (id, itemId) => req('DELETE', `/characters/${id}/items/${itemId}`),

  swapSpell: (id, removeSpellId, catalogSpellId) => req('POST', `/characters/${id}/spells/swap`, { removeSpellId, catalogSpellId }),
  addSpell: (id, catalogSpellId) => req('POST', `/characters/${id}/spells`, { catalogSpellId }),
  setSlot: (id, level, used) => req('PATCH', `/characters/${id}/spell-slots/${level}`, { used }),
  setResource: (id, resourceId, current) => req('PATCH', `/characters/${id}/resources/${resourceId}`, { current }),
  setLore: (id, loreId, content) => req('PATCH', `/characters/${id}/lore/${loreId}`, { content }),

  longRest: (id) => req('POST', `/characters/${id}/rest/long`),
  shortRest: (id) => req('POST', `/characters/${id}/rest/short`),
  spendHitDie: (id, amount) => req('POST', `/characters/${id}/spend-hit-die`, { amount }),

  cast: (id, body) => req('POST', `/characters/${id}/cast`, body),
  wildShape: (id, beastKey) => req('POST', `/characters/${id}/wild-shape`, { beastKey }),
  summonFamiliar: (id, beastKey) => req('POST', `/characters/${id}/familiar`, { beastKey }),
  setEffectHp: (id, effectId, hp) => req('PATCH', `/characters/${id}/effects/${effectId}`, { hp }),
  endEffect: (id, effectId) => req('DELETE', `/characters/${id}/effects/${effectId}`),
  getBeastOptions: (id, mode, cr) =>
    req('GET', `/characters/${id}/beast-options?mode=${encodeURIComponent(mode)}${cr != null ? `&cr=${encodeURIComponent(cr)}` : ''}`),
  markBeastSeen: (id, beastKey) => req('POST', `/characters/${id}/seen-beasts`, { beastKey }),

  getLevelup: (id) => req('GET', `/characters/${id}/levelup`),
  applyLevelup: (id, payload) => req('POST', `/characters/${id}/levelup`, payload),
};
