# SneakerLooks

Escolha o tênis e a IA monta o look com as roupas que você já tem.

## Como funciona
1. A foto é recortada no próprio navegador (`lib/imagem.ts`).
2. `POST /api/analisar` manda a peça ao Gemini e devolve a ficha.
3. `POST /api/looks` manda as fichas em texto e devolve até 3 looks. O servidor descarta look com peça que não existe ou sem parte de cima e de baixo.
4. Curti, Nada a ver e Usei hoje entram no próximo pedido.

## Rodar
    npm install
    cp .env.example .env.local   # preencha GEMINI_API_KEY
    npm run dev

Banco, login e fotos ficam no Supabase, com RLS: cada pessoa só acessa o que é dela.
Limite de IA por dia: 80 chamadas por pessoa e 600 no total (função `consumir_ia`).

Teste rápido da IA: abra `/api/saude`. Mostra modelo e tempo de resposta (resultado guardado por 5 minutos).

## Licença
AGPL-3.0, por causa da biblioteca `@imgly/background-removal`.
