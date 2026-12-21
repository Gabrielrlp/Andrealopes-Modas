# Andréa Lopes · Moda Feminina

Landing page da loja Andréa Lopes (Uberlândia – MG). Ela tem três objetivos:

1. **Gerar conversas no WhatsApp.** Todo botão abre o WhatsApp da loja, (34) 98857-2521, com uma mensagem já pronta que diz de onde a cliente veio e o que ela quer.
2. **Mostrar uma prévia das roupas.** A vitrine tem filtros e uma ficha para cada peça, onde a cliente escolhe cor, tamanho e se prefere o condicional ou provar na loja.
3. **Explicar o condicional e a loja física.** Há um passo a passo do condicional, os contatos, o Instagram e um formulário "Monte sua seleção" para captar leads.

É um site estático (HTML, CSS e JS puros), sem frameworks, sem banco de dados, sem cookies e sem rastreadores.

## Estrutura

```
index.html              página
assets/css/styles.css   visual (mobile first)
assets/js/data.js       ← dados da loja e da vitrine (é aqui que se edita)
assets/js/main.js       comportamento (vitrine, ficha, formulário, WhatsApp)
assets/js/boot.js       marca "JS ativo" antes da pintura
assets/img/             fotos otimizadas (.webp + .jpg)
assets/fonts/           Cormorant Garamond + Jost (servidas localmente)
_headers / vercel.json  cabeçalhos de segurança para a hospedagem
tests/                  servidor local + testes automatizados (Playwright)
```

## Como editar

**Telefone, Instagram, endereço e horário:** edite `STORE` em `assets/js/data.js`. Enquanto `address` e `hours` estiverem vazios, o site oferece "pedir localização/horário pelo WhatsApp".

> Se o número de WhatsApp mudar, troque também os `href="https://wa.me/5534988572521"` do `index.html`. Eles são o link reserva para quem está sem JavaScript.

**Adicionar uma peça na vitrine:**

1. Salve a foto em `assets/img/` nos formatos `.webp` e `.jpg`, com o mesmo nome (ex.: `vestido-longo-verde.webp` e `vestido-longo-verde.jpg`). Fotos em pé, de preferência na proporção 2:3, com uns 900 px de largura.
2. Copie um item de `PRODUCTS` em `data.js` e troque nome, subtítulo, categoria, imagem, largura e altura da foto, texto alternativo, características e cores.
3. Os filtros da vitrine se montam sozinhos a partir das categorias.

## Rodar e testar localmente

```bash
npm install          # só na primeira vez (instala o Playwright)
npx playwright install chromium
npm start            # http://127.0.0.1:4173
npm test             # roda os testes em 6 tamanhos de tela
```

Os testes cobrem:

- console limpo e CSP ativa
- cabeçalhos de segurança
- nenhuma rolagem horizontal
- imagens e fontes carregadas
- alvos de toque com 40 px ou mais
- todos os links de WhatsApp e Instagram
- âncoras internas
- filtros, ficha da peça (abrir, validar, fechar com X, Esc e clique fora)
- formulário (validação, mensagem gerada, entrada maliciosa)
- etiqueta que vira e barra fixa
- funcionamento sem JavaScript

## Publicar

Funciona em qualquer hospedagem estática. Recomendadas, por aplicarem os cabeçalhos de segurança:

- **Netlify** ou **Cloudflare Pages**: leem o arquivo `_headers`.
- **Vercel**: lê o `vercel.json`.
- **GitHub Pages** também funciona, mas não envia cabeçalhos HTTP. Nesse caso vale só a CSP do `<meta>`, sem HSTS e sem `frame-ancestors`.

Depois de publicar, confira em https://securityheaders.com e https://observatory.mozilla.org.

## Segurança

- **Content-Security-Policy restritiva**: `default-src 'none'`, scripts, estilos, fontes e imagens só do próprio domínio, nada inline, `form-action 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`.
- **Trusted Types obrigatório**: o navegador bloqueia qualquer tentativa de injetar HTML ou script por texto. O código monta a página só com `createElement` e `textContent`.
- **Entradas tratadas**: o formulário valida o nome (só letras) e aceita apenas opções que existem na página, descartando valores forjados. Também remove caracteres invisíveis, de controle e de direção (bidi), além das marcas de formatação do WhatsApp, e limita o tamanho de cada campo. O texto sai da página só dentro do link `wa.me`, codificado.
- **Privacidade**: nenhum dado é guardado ou enviado a servidor. A mensagem só existe no WhatsApp da cliente até ela tocar em enviar. A conversa em si tem a criptografia de ponta a ponta do próprio WhatsApp.
- **Cabeçalhos**: HSTS (com preload), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` (câmera, microfone, localização etc. desligados), `COOP`, `CORP` e `COEP`.
- **Links externos** com `rel="noopener noreferrer"`.
- **Zero dependências de terceiros**: fontes, ícones e imagens são servidos pelo próprio site, sem CDN.
