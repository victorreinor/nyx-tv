// Qual aparelho este pacote atende. Decidido no BUILD (o scripts/apk.ts define VITE_PLATFORM=fire), e não
// em tempo de execução: no .wgt da Samsung tudo que depende disto é `false` e sai do pacote.
// Todo comportamento novo do Fire TV passa por aqui, para não mudar nada na Samsung.
export const isFireTv = import.meta.env.VITE_PLATFORM === 'fire';
// TV LG (webOS): toca pelo <video> do navegador, sem AVPlay. Também decidido no build (scripts/webos.ts).
export const isWebOS = import.meta.env.VITE_PLATFORM === 'webos';
