import { pickTheme } from "./themes.js";

export function renderThemed(brief, content) {
  const business = brief.business || {};
  const theme = pickTheme(business.category);
  const phone = (business.phone || "").replace(/\D/g, "");
  const waLink = phone ? `https://wa.me/${phone.startsWith("55") ? phone : `55${phone}`}` : "#";

  const services = (content.services || []).map((s) => `
    <li class="card">
      <strong>${esc(s.title)}</strong>
      <p>${esc(s.description)}</p>
    </li>`).join("\n");

  const proof = (content.proofPoints || []).map((p) => `<li>${esc(p)}</li>`).join("\n");

  const faq = (content.faq || []).map((f) => `
    <details>
      <summary>${esc(f.q)}</summary>
      <p>${esc(f.a)}</p>
    </details>`).join("\n");

  const galleryQuery = encodeURIComponent(theme.keywords);
  const heroImg = `https://source.unsplash.com/1600x900/?${galleryQuery}`;
  const galleryImg = `https://source.unsplash.com/800x600/?${galleryQuery}`;

  return `<!doctype html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(business.name || "Site")}</title>
<meta name="description" content="${esc(content.subheadline || "")}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Lora:ital,wght@0,400;0,600;0,700;1,400&family=Playfair+Display:wght@400;700;800&family=Merriweather:wght@400;700&family=Roboto+Condensed:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{
  --brand:${theme.brand};
  --brand-deep:${theme.brandDeep};
  --ink:${theme.ink};
  --accent:${theme.accent};
  --bg:${theme.bg};
  --card:${theme.card};
  --muted:#6b7280;
  --radius:14px;
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{font:16px/1.65 ${theme.font};color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased}
img{max-width:100%;display:block}
a{color:inherit}

/* HERO */
.hero{
  position:relative;
  min-height:540px;
  display:grid;
  place-items:center;
  text-align:center;
  color:#fff;
  padding:64px 24px;
  background: linear-gradient(135deg, rgba(0,0,0,0.55), rgba(0,0,0,0.4)), url('${heroImg}') center/cover;
}
.hero::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 60%,rgba(0,0,0,0.4));pointer-events:none}
.hero-inner{position:relative;z-index:1;max-width:840px}
.hero .emoji{font-size:48px;margin-bottom:12px}
.hero h1{font-size:clamp(32px,5vw,52px);font-weight:800;letter-spacing:-0.02em;line-height:1.05;margin-bottom:16px;text-shadow:0 2px 18px rgba(0,0,0,0.4)}
.hero p{font-size:clamp(16px,2vw,20px);max-width:640px;margin:0 auto 28px;opacity:0.95}
.cta-row{display:inline-flex;gap:12px;flex-wrap:wrap;justify-content:center}
.cta{display:inline-flex;align-items:center;gap:8px;padding:14px 26px;border-radius:999px;text-decoration:none;font-weight:700;font-size:15px;transition:transform .15s ease,box-shadow .25s ease}
.cta:hover{transform:translateY(-2px);box-shadow:0 14px 30px rgba(0,0,0,.25)}
.cta.primary{background:var(--accent);color:var(--brand-deep)}
.cta.secondary{background:rgba(255,255,255,.18);color:#fff;border:1.5px solid #fff;backdrop-filter:blur(8px)}

/* SECTIONS */
section{padding:64px 24px}
.container{max-width:1080px;margin:0 auto}
section h2{font-size:clamp(24px,3.5vw,34px);font-weight:800;letter-spacing:-0.01em;margin-bottom:8px;color:var(--brand-deep)}
section .lead{color:var(--muted);font-size:17px;margin-bottom:32px;max-width:680px}

/* ABOUT */
.about{display:grid;grid-template-columns:1.2fr .8fr;gap:48px;align-items:center}
.about p{font-size:17px;line-height:1.75;color:var(--ink)}
.about .photo{border-radius:var(--radius);overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.12);aspect-ratio:4/3}

/* SERVICES */
.services{background:var(--card)}
.services ul{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}
.services .card{background:#fff;border-radius:var(--radius);padding:24px;box-shadow:0 6px 24px rgba(0,0,0,.06);border-top:4px solid var(--brand);transition:transform .2s ease,box-shadow .25s ease}
.services .card:hover{transform:translateY(-4px);box-shadow:0 18px 40px rgba(0,0,0,.12)}
.services .card strong{display:block;color:var(--brand-deep);font-size:18px;margin-bottom:8px;font-weight:700}
.services .card p{color:var(--muted);font-size:15px}

/* PROOF */
.proof ul{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.proof li{padding:16px 20px 16px 48px;position:relative;background:var(--card);border-radius:var(--radius);font-weight:600}
.proof li::before{content:"✓";position:absolute;left:18px;top:50%;transform:translateY(-50%);width:24px;height:24px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px}

/* FAQ */
.faq details{background:#fff;border:1px solid rgba(0,0,0,.08);border-radius:var(--radius);padding:18px 22px;margin-bottom:12px;box-shadow:0 4px 12px rgba(0,0,0,.04)}
.faq summary{cursor:pointer;font-weight:700;color:var(--brand-deep);outline:none;list-style:none}
.faq summary::-webkit-details-marker{display:none}
.faq summary::before{content:"+";margin-right:10px;color:var(--brand);font-weight:800}
.faq details[open] summary::before{content:"−"}
.faq p{margin-top:12px;color:var(--ink)}

/* CONTACT */
.contact{background:var(--brand-deep);color:#fff;text-align:center}
.contact h2{color:#fff}
.contact .info{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px;margin:28px 0 36px}
.contact .info div{background:rgba(255,255,255,.08);padding:18px;border-radius:var(--radius)}
.contact .info strong{display:block;color:var(--accent);font-size:13px;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px}

footer{padding:24px;text-align:center;color:var(--muted);font-size:13px;background:var(--bg)}

@media (max-width:760px){
  .about{grid-template-columns:1fr}
  .hero{min-height:480px;padding:56px 20px}
}
</style>
</head>
<body>

<header class="hero">
  <div class="hero-inner">
    <div class="emoji">${theme.heroEmoji}</div>
    <h1>${esc(content.headline)}</h1>
    <p>${esc(content.subheadline)}</p>
    <div class="cta-row">
      <a class="cta primary" href="${esc(waLink)}">${esc(content.ctaPrimary)} →</a>
      <a class="cta secondary" href="#servicos">${esc(content.ctaSecondary)}</a>
    </div>
  </div>
</header>

<section class="about">
  <div class="container about">
    <div>
      <h2>Sobre a ${esc(business.name || theme.name)}</h2>
      <p>${esc(content.about)}</p>
    </div>
    <div class="photo">
      <img src="${galleryImg}" alt="${esc(business.name || "")}">
    </div>
  </div>
</section>

<section class="services" id="servicos">
  <div class="container">
    <h2>Nossos Serviços</h2>
    <p class="lead">O que entregamos para você ou seu negócio.</p>
    <ul>${services}</ul>
  </div>
</section>

<section class="proof">
  <div class="container">
    <h2>Por que nos escolher</h2>
    <ul>${proof}</ul>
  </div>
</section>

${faq ? `
<section class="faq" style="background:var(--card)">
  <div class="container">
    <h2>Dúvidas frequentes</h2>
    ${faq}
  </div>
</section>` : ""}

<section class="contact">
  <div class="container">
    <h2>Fale com a gente</h2>
    <div class="info">
      ${business.phone ? `<div><strong>Telefone</strong>${esc(business.phone)}</div>` : ""}
      ${business.email ? `<div><strong>Email</strong>${esc(business.email)}</div>` : ""}
      ${business.address ? `<div><strong>Endereço</strong>${esc(business.address)}</div>` : ""}
    </div>
    <a class="cta primary" href="${esc(waLink)}">${esc(content.ctaPrimary)} →</a>
  </div>
</section>

<footer>© ${new Date().getFullYear()} ${esc(business.name || theme.name)} — site gerado em <a href="#">${esc((new Date()).toLocaleDateString("pt-BR"))}</a></footer>

</body>
</html>`;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}
