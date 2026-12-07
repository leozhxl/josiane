/* ── BLACK NOVEMBER — 30% OFF na compra de 2 cursos ──────────
   Para ligar/desligar a oferta, mude "ativo" abaixo.
   Para mudar o período, ajuste "inicio" e "fim".           */
(function () {
  var PROMO = {
    ativo: false,
    nome: 'BLACK NOVEMBER',
    chamada: '30% OFF na compra de 2 cursos',
    minItens: 2,
    percentual: 30,
    inicio: '2026-10-30T00:00:00',
    fim:    '2026-11-30T23:59:59'
  };

  function vigente() {
    if (!PROMO.ativo) return false;
    var agora = new Date();
    if (PROMO.inicio && agora < new Date(PROMO.inicio)) return false;
    if (PROMO.fim    && agora > new Date(PROMO.fim))    return false;
    return true;
  }

  /* recebe o carrinho e devolve subtotal, desconto, total e
     quantos cursos ainda faltam para destravar a oferta */
  function calc(cart) {
    var lista    = cart || [];
    var subtotal = lista.reduce(function (s, i) { return s + i.price * i.qty; }, 0);
    var qtd      = lista.reduce(function (s, i) { return s + i.qty; }, 0);
    var aplicada = vigente() && qtd >= PROMO.minItens;
    var desconto = aplicada ? subtotal * PROMO.percentual / 100 : 0;
    return {
      subtotal: subtotal,
      qtd:      qtd,
      aplicada: aplicada,
      desconto: desconto,
      total:    subtotal - desconto,
      faltam:   vigente() ? Math.max(0, PROMO.minItens - qtd) : 0
    };
  }

  /* bloco de aviso usado no carrinho e no checkout */
  function aviso(r) {
    if (!vigente() || !r.qtd) return '';
    if (r.aplicada) {
      return '<div class="promo-aviso promo-aviso-ok">' +
        '<i class="ti ti-discount-2"></i> ' + PROMO.nome + ': ' + PROMO.percentual + '% OFF aplicado!' +
      '</div>';
    }
    return '<div class="promo-aviso">' +
      '<i class="ti ti-gift"></i> Adicione mais ' + r.faltam + ' curso' + (r.faltam > 1 ? 's' : '') +
      ' e ganhe ' + PROMO.percentual + '% OFF' +
    '</div>';
  }

  window.PROMO = {
    config:  PROMO,
    vigente: vigente,
    calc:    calc,
    aviso:   aviso
  };
})();
