(function () {
  var MAX_PLACES = 50;
  var TEAM_SIZE = 5;
  var TABLE = 'pandemie_teams';

  var el = function (id) { return document.getElementById(id); };
  var sb = null;
  var lastTeams = [];

  function initSupabase() {
    if (typeof SUPABASE_URL === 'undefined' || typeof SUPABASE_KEY === 'undefined') return null;
    try { return window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY); } catch (e) { return null; }
  }

  function escapeHtml(text) {
    var d = document.createElement('div');
    d.textContent = text == null ? '' : text;
    return d.innerHTML;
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

  // ── Rendu de la liste des équipes ──
  function renderTeams(teams) {
    var list = el('teamsList');
    if (teams.length === 0) {
      list.innerHTML = '<p class="muted" id="emptyTeams">Aucune équipe inscrite pour le moment.</p>';
      return;
    }
    list.innerHTML = '';
    teams.slice().reverse().forEach(function (team) {
      var card = document.createElement('div');
      card.className = 'team-card';
      var date = new Date(team.created_at);
      var dateStr = date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
        ' ' + date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      var membersHtml = team.members.map(function (m) {
        return '<li><strong>' + escapeHtml(m.name) + '</strong> — ' + escapeHtml(m.rang) + ' · ' + escapeHtml(m.spe) +
          ' <span class="member-role">(joueur : ' + escapeHtml(m.player) + ')</span></li>';
      }).join('');
      card.innerHTML =
        '<div class="team-card-head"><span>Équipe de ' + escapeHtml(team.members[0].player) + '</span><span class="team-date">' + dateStr + '</span></div>' +
        '<ul class="team-members">' + membersHtml + '</ul>';
      list.appendChild(card);
    });
  }

  function showStatus(msg, cls) {
    var st = el('cloudStatus');
    st.style.display = 'block';
    st.textContent = msg;
    st.className = 'cloud-status' + (cls ? ' ' + cls : '');
  }

  function refresh() {
    if (!sb) {
      showStatus('⚠ Configuration Supabase absente — impossible de charger les inscriptions.', 'warn');
      return Promise.resolve();
    }
    return sb.from(TABLE).select('id,created_at,members').order('created_at', { ascending: true }).then(function (res) {
      if (res.error) {
        showStatus('⚠ Erreur de chargement : ' + res.error.message, 'warn');
        return;
      }
      lastTeams = res.data || [];
      updatePlaces(lastTeams);
      renderTeams(lastTeams);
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
    showStatus('⏳ Envoi en cours...', '');

    sb.from(TABLE).insert([{ members: members }]).then(function (res) {
      if (res.error) {
        showStatus('⚠ Erreur lors de l\'enregistrement : ' + res.error.message, 'warn');
        submitBtn.disabled = false;
        return;
      }
      el('teamForm').reset();
      buildMemberFields();
      showStatus('✓ Équipe inscrite avec succès !', 'ok');
      refresh();
    });
  });

  sb = initSupabase();
  buildMemberFields();
  refresh();
})();
