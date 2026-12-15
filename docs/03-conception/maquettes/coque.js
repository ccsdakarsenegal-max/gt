// Coque commune des maquettes : en-tête, menu latéral (bureau), barre d'onglets (mobile).
const ICONES = {
  tableau: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  poste: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  vols: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
  radios: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 010 8.4M7.8 16.2a6 6 0 010-8.4M19 5a10 10 0 010 14M5 19A10 10 0 015 5"/>',
  journal: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  releve: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  route: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
};
const ico = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n]}</svg>`;
const MENU = [
  ["tableau", "Tableau de bord", "Tableau", "tableau-de-bord.html"],
  ["poste", "Mon poste", "Poste", "armement.html"],
  ["vols", "Vols du jour", "Vols", "vols.html"],
  ["radios", "Radios", "", "#"],
  ["journal", "Main courante", "Journal", "main-courante.html"],
  ["releve", "Relève", "Relève", "releve.html"],
  ["route", "Feuille de route", "", "#"],
];
const page = document.body.dataset.page;
const actif = (id) => (id === page ? ' aria-current="page"' : "");
const app = document.querySelector(".app");

app.insertAdjacentHTML("afterbegin", `
<header class="entete">
  <div class="marque-logo" aria-hidden="true">GT</div>
  <div class="horloges" aria-label="Horloges">
    <time><span>UTC</span>14:32Z</time>
    <time class="secondaire"><span>Paris</span>15:32</time>
    <time class="secondaire"><span>Récife</span>11:32</time>
  </div>
  <span class="etat etat-plein">Phase Alpha</span>
  <div class="espace"></div>
  <div class="moi"><b>Ltt Diop</b><span class="muet">Poste FC</span></div>
  <a class="btn btn-detresse" href="detresse.html">DÉTRESSE</a>
</header>
<nav class="menu-lateral" aria-label="Navigation principale">
  <ul>${MENU.map(([id, l, , h]) => `<li><a href="${h}"${actif(id)}>${ico(id)}${l}</a></li>`).join("")}</ul>
  <span class="etiquette">Compte</span>
  <ul><li><a href="connexion.html">Se déconnecter</a></li></ul>
</nav>`);

app.insertAdjacentHTML("beforeend", `
<nav class="barre-bas" aria-label="Navigation principale">
  ${MENU.filter((m) => m[2]).map(([id, , c, h]) => `<a href="${h}"${actif(id)}>${ico(id)}${c}</a>`).join("")}
</nav>`);

// Afficher / masquer le mot de passe
document.querySelectorAll("[data-voir]").forEach((b) => b.addEventListener("click", () => {
  const i = document.getElementById(b.dataset.voir);
  const v = i.type === "password";
  i.type = v ? "text" : "password";
  b.textContent = v ? "Masquer" : "Afficher";
}));
