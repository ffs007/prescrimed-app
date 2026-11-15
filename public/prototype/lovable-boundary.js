/* Fronteira de paciente única. Tudo que é do PACIENTE e vive fora do objeto do caso é apagado aqui:
   relatório de alta, atestado/declaração, dados de segurança (creatinina, gestação), registro de PCR,
   exceções de segurança justificadas e entradas de escores. Preferências do médico (blocos de texto salvos,
   prevalências, escores favoritos, estilo de documento) NÃO são tocadas.
   Chamado em: "Novo atendimento" (app.js) e próximo paciente do Modo Emergência (lovable-emghygiene.js). */
(function () {
  "use strict";
  var KEYS = ["psx.alta", "psx.alta.versoes", "psx.ambulatory-docs", "psx.safepac", "psx.pcr"];

  function reset() {
    KEYS.forEach(function (k) { try { localStorage.removeItem(k); } catch (_) {} });
    try { if (window.PSX_CDSS_RESET) window.PSX_CDSS_RESET(); } catch (_) {}
    try { if (window.PSX_SAFE_RESET) window.PSX_SAFE_RESET(); } catch (_) {}
    try { var C = window.PSAPP && window.PSAPP.test && window.PSAPP.test.C(); if (C) C.rxAll = false; } catch (_) {}
  }
  window.PSX_BOUNDARY = { reset: reset, keys: KEYS.slice() };
})();
