(function () {
  var MAX_PLACES = 50;
  var TEAM_SIZE = 5;
  var TABLE = 'pandemie_teams';

  var el = function (id) { return document.getElementById(id); };
  var sb = null;
  var lastTeams = [];

  var _S = 'class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  var ICO_WARN = '<svg ' + _S + '><path d="M12 3.5 2.5 20h19L12 3.5Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.4" r="0.6" fill="currentColor" stroke="none"/></svg>';
  var ICO_OK = '<svg ' + _S + '><path d="M5 13l4 4L19 7"/></svg>';
  var ICO_LOADING = '<svg ' + _S + '><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 1.8"/></svg>';

  function escapeHtml(text) {
    var d = document.createElement('div');
    d.textContent = text == null ? '' : text;
    return d.innerHTML;
  }

  function initSupabase() {
    if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_KEY === 'undefined') return null;
    try { return window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY); } catch (e) { return null; }
  }

  // ── Génère les 5 blocs de membres du formulaire ──
  function buildMemberFields() {
    var wrap = el('membersWrap');
    wrap.innerHTML = '';
    for (var i = 1; i <= TEAM_SIZE; i++) {
      var block = document.createElement('div');
      block.className = 'member-block';
      block.innerHTML =
        '<div class="member-title">Membre ' + i + (i === 1 ? ' (chef d\'équipe)' : '') + '</div>' +
        '<div class="member-grid">' +
          '<div class="field">' +
            '<label>Nom du personnage</label>' +
            '<input type="text" id="m' + i + '_name" maxlength="40" required>' +
          '</div>' +
          '<div class="field">' +
            '<label>Nom du joueur (Discord / pseudo)</label>' +
            '<input type="text" id="m' + i + '_player" maxlength="40" required>' +
          '</div>' +
          '<div class="field">' +
            '<label>Rang du ninja</label>' +
            '<select id="m' + i + '_rang" required>' +
              '<option value="">— Choisir —</option>' +
              '<option value="Genin">Genin</option>' +
              '<option value="Chunin">Chunin</option>' +
              '<option value="Jonin">Jonin</option>' +
            '</select>' +
          '</div>' +
          '<div class="field">' +
            '<label>Spécialité</label>' +
            '<select id="m' + i + '_spe" required>' +
              '<option value="">— Choisir —</option>' +
              '<option value="Médecin">Médecin</option>' +
              '<option value="Combattant">Combattant</option>' +
              '<option value="Éclaireur">Éclaireur</option>' +
              '<option value="Autre">Autre</option>' +
            '</select>' +
          '</div>' +
        '</div>';
      wrap.appendChild(block);
    }
  }

  // ── Mise à jour de la barre de places ──
  function updatePlaces(teams) {
    var used = teams.length * TEAM_SIZE;
    var pct = Math.min(100, Math.round((used / MAX_PLACES) * 100));
    el('placesFill').style.width = pct + '%';
    el('placesText').textContent = used + ' / ' + MAX_PLACES + ' places prises';
    el('teamsText').textContent = teams.length + ' équipe' + (teams.length > 1 ? 's' : '') + ' inscrite' + (teams.length > 1 ? 's' : '');

    var remaining = MAX_PLACES - used;
    var full = remaining < TEAM_SIZE;
    el('submitBtn').disabled = full;
    el('submitBtn').textContent = full ? 'Complet — plus de place pour une équipe' : 'Inscrire l\'équipe';
  }

  function showStatus(html, cls) {
    var st = el('cloudStatus');
    st.style.display = 'block';
    st.innerHTML = html;
    st.className = 'cloud-status' + (cls ? ' ' + cls : '');
  }

  function refresh() {
    if (!sb) {
      showStatus(ICO_WARN + ' Configuration Supabase absente — impossible de charger les inscriptions.', 'warn');
      return Promise.resolve();
    }
    return sb.from(TABLE).select('id').then(function (res) {
      if (res.error) {
        showStatus(ICO_WARN + ' Erreur de chargement : ' + escapeHtml(res.error.message), 'warn');
        return;
      }
      lastTeams = res.data || [];
      updatePlaces(lastTeams);
    });
  }

  // ── Soumission du formulaire ──
  el('teamForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var errEl = el('formError');
    errEl.textContent = '';
    errEl.style.color = '';

    if (!sb) {
      errEl.textContent = 'Configuration Supabase absente, impossible d\'enregistrer l\'équipe.';
      return;
    }

    var used = lastTeams.length * TEAM_SIZE;
    if (MAX_PLACES - used < TEAM_SIZE) {
      errEl.textContent = 'Il ne reste plus assez de places pour inscrire une équipe complète.';
      return;
    }

    if (!el('acceptTraitre').checked) {
      errEl.textContent = 'Vous devez accepter les conditions de l\'équipe pour vous inscrire.';
      return;
    }

    var members = [];
    for (var i = 1; i <= TEAM_SIZE; i++) {
      var name = el('m' + i + '_name').value.trim();
      var player = el('m' + i + '_player').value.trim();
      var rang = el('m' + i + '_rang').value;
      var spe = el('m' + i + '_spe').value;
      if (!name || !player || !rang || !spe) {
        errEl.textContent = 'Merci de remplir tous les champs pour les ' + TEAM_SIZE + ' membres de l\'équipe.';
        return;
      }
      members.push({ name: name, player: player, rang: rang, spe: spe });
    }

    var submitBtn = el('submitBtn');
    submitBtn.disabled = true;
    showStatus(ICO_LOADING + ' Envoi en cours...', '');

    sb.from(TABLE).insert([{ members: members }]).then(function (res) {
      if (res.error) {
        showStatus(ICO_WARN + ' Erreur lors de l\'enregistrement : ' + escapeHtml(res.error.message), 'warn');
        submitBtn.disabled = false;
        return;
      }
      el('teamForm').reset();
      buildMemberFields();
      showStatus(ICO_OK + ' Équipe inscrite avec succès !', 'ok');
      refresh();
    });
  });

  sb = initSupabase();
  buildMemberFields();
  refresh();
})();
