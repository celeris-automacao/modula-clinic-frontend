# Política de cache e atualização do Flutter Web

## Situação encontrada

- O app usa o `flutter_bootstrap.js` padrão do Flutter; não há registro manual
  de service worker nem uma política própria que mantenha uma versão fixa.
- O service worker e `version.json` são artefatos gerados por `flutter build
  web`; não devem ser adicionados manualmente ao código-fonte.
- Este workspace não contém configuração de CI/CD, CDN ou servidor de produção.
  Antes desta política, portanto, não era possível confirmar ou alterar os
  headers efetivamente servidos em produção.

## Política adicionada

O arquivo [`web/_headers`](../web/_headers) define revalidação para o documento
HTML e os recursos não versionados que iniciam/atualizam o app (`index.html`,
`flutter_bootstrap.js`, `flutter.js`, `flutter_service_worker.js`, `version.json`
e os bundles principais). O formato é reconhecido por Cloudflare Pages e
Netlify. Em outro provedor, a configuração equivalente precisa ser aplicada no
servidor/CDN.

Não configure `immutable` para HTML, bootstrap, worker, versionamento ou bundles
com nomes estáveis. Recursos com hash imutável no caminho podem receber cache
longo, desde que o hash seja alterado em cada conteúdo diferente.

## Procedimento de deploy

1. Gerar a versão de produção com `flutter build web --release`.
2. Publicar o conteúdo completo de `build/web` de forma atômica, incluindo o
   `_headers` e os artefatos gerados nessa mesma build.
3. Invalidar no CDN qualquer cache anterior para `index.html`,
   `flutter_bootstrap.js`, `flutter_service_worker.js` e `version.json`.
4. Verificar os headers HTTP do domínio publicado e confirmar que uma sessão
   aberta recebe a versão nova ao recarregar. Validar também uma instalação PWA
   e uma janela privada para separar cache local de cache de origem/CDN.

O arquivo `_headers` não foi validado contra um domínio de produção porque
nenhum provedor ou ambiente de deploy está configurado neste workspace.
