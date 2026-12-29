// Sede online do Mais Delivery Ibiá: quem está na mesma sala se vê e conversa ao vivo.
// Nada é gravado: nomes e mensagens existem só enquanto a pessoa está na página.
import { DurableObject } from "cloudflare:workers";
import { limpa, filtra } from "./filtro.js";

const SALAS = ["fora", "recepcao", "sede", "criacao", "intel", "socios", "estudio", "cafe", "lounge"];
const BONECOS = ["carrossel", "ti", "copy", "pagina", "motion", "trafego", "estrategista", "blazer"];
const LOTACAO = 80; // pessoas por sede; passou disso, abre a sede 2, 3...
const POR_REDE = 25; // conexões da mesma internet

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== "/ao-vivo") return env.ASSETS.fetch(req);
    if (req.headers.get("Upgrade") !== "websocket") return new Response("Use a página da sede.", { status: 426 });
    const origem = req.headers.get("Origin");
    if (!origem || new URL(origem).host !== url.host) return new Response("Origem recusada", { status: 403 });
    const n = Math.min(40, Math.max(1, parseInt(url.searchParams.get("n")) || 1));
    return env.SEDE.get(env.SEDE.idFromName("sede-" + n)).fetch(req);
  },
};

export class Sede extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  vivos() { return this.ctx.getWebSockets().filter((w) => w.readyState === 1); }
  de(w) { return w.deserializeAttachment() || {}; }
  manda(w, m) { try { w.send(JSON.stringify(m)); } catch {} }
  publico(d) { return { id: d.id, n: d.n, a: d.a, s: d.s, x: d.x, y: d.y }; }
  total() { const n = this.vivos().filter((w) => this.de(w).s).length; for (const w of this.vivos()) this.manda(w, { t: "on", n }); }

  async fetch(req) {
    const par = new WebSocketPair(), w = par[1], rede = req.headers.get("CF-Connecting-IP") || "local", l = this.vivos();
    this.ctx.acceptWebSocket(w);
    const fecha = (c, m) => this.ctx.waitUntil(new Promise((ok) => setTimeout(() => { try { w.close(c, m); } catch {} ok(); }, 60)));
    if (l.length >= (+this.env.LOTACAO || LOTACAO)) { this.manda(w, { t: "cheia" }); fecha(4001, "cheia"); }
    else if (l.filter((o) => this.de(o).rede === rede).length >= POR_REDE) { this.manda(w, { t: "limite" }); fecha(4002, "limite"); }
    else {
      const d = { id: crypto.randomUUID().slice(0, 8), rede, den: [], mudo: 0, um: 0, up: 0, k: 0 };
      w.serializeAttachment(d);
      this.manda(w, { t: "oi", id: d.id, gente: l.map((o) => this.de(o)).filter((o) => o.s).map((o) => this.publico(o)) });
    }
    return new Response(null, { status: 101, webSocket: par[0] });
  }

  async webSocketMessage(w, cru) {
    if (typeof cru !== "string" || cru.length > 600) return w.close(4003, "mensagem");
    let m; try { m = JSON.parse(cru); } catch { return; }
    const d = this.de(w), agora = Date.now(); if (!d.id) return w.close(4002, "limite"); if ( !m || typeof m !== "object") return;
    if (m.t === "p") {
      if (agora - d.up < 120) return; d.up = agora;
      const num = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 50), novo = !d.s;
      if (!SALAS.includes(m.s)) return;
      Object.assign(d, { n: limpa(m.n) || "Visitante", a: BONECOS.includes(m.a) ? m.a : BONECOS[0], s: m.s, x: num(m.x, 3, 97), y: num(m.y, 40, 99) });
      w.serializeAttachment(d);
      for (const o of this.vivos()) if (o !== w) this.manda(o, { t: "p", ...this.publico(d) });
      if (novo) this.total();
    } else if (m.t === "m" && d.s) {
      if (agora - d.um < 1200 || agora < d.mudo) return; d.um = agora; w.serializeAttachment(d);
      const x = filtra(m.x); if (!x) return;
      for (const o of this.vivos()) if (o !== w && this.de(o).s === d.s) this.manda(o, { t: "m", id: d.id, x });
    } else if (m.t === "d") {
      // três denúncias de redes diferentes calam a pessoa por 10 minutos
      const o = this.vivos().find((q) => this.de(q).id === m.id); if (!o || o === w) return;
      const e = this.de(o); if (!e.den.includes(d.rede)) e.den.push(d.rede);
      if (e.den.length >= 3) { e.mudo = agora + 6e5; e.den = []; this.manda(o, { t: "calado" }); }
      o.serializeAttachment(e);
    } else if (m.t === "k") {
      if (d.k >= 3) return w.close(4004, "chave");
      d.k++; if (this.env.CHAVE && m.c === this.env.CHAVE) { d.adm = 1; d.k = 0; this.manda(w, { t: "adm" }); }
      w.serializeAttachment(d);
    } else if (m.t === "x" && d.adm) {
      const o = this.vivos().find((q) => this.de(q).id === m.id); if (o) { this.manda(o, { t: "fora" }); o.close(4005, "removido"); }
    }
  }
  sai(w) { const d = this.de(w); if (!d.s) return; w.serializeAttachment({}); for (const o of this.vivos()) if (o !== w) this.manda(o, { t: "s", id: d.id }); this.total(); }
  async webSocketClose(w, c) { this.sai(w); try { w.close(c === 1005 || c === 1006 ? 1000 : c); } catch {} }
  async webSocketError(w) { this.sai(w); }
}
