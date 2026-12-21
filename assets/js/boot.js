/* Marca que o JS está ativo antes da pintura (evita "piscar" nas animações).
   Arquivo externo para manter a Content-Security-Policy sem 'unsafe-inline'. */
document.documentElement.classList.add('js');
