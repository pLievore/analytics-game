# JOIN dos Dados 🎄

Amigo secreto de Natal da Analytics Pluxee, em pares de frases. É uma página para celular, em pixel art isométrica, e o Dorian recebe as pessoas na sala.

## Como funciona

1. **Cadastro, até domingo 29/11:** a pessoa informa nome, telefone e o presente que quer ganhar (até R$ 100), e monta o bonequinho dela.
2. **Sorteio, segunda 30/11:** a organização sorteia no `/admin`. A partir daí o cadastro fecha. A data do dia 29 é só um aviso; o cadastro fica aberto até alguém clicar em sortear.
3. **Resultado:** cada pessoa volta ao link e vê três coisas:
   - o código dela (A7, B7...);
   - a metade da frase que recebeu;
   - o pedido de presente de quem ela tirou, sem o nome.
4. **Festa, sexta 11/12 a partir das 16h, no Outback · Shopping Eldorado:** vai em ordem. O A1 lê a frase, quem tem a continuação se pronuncia, e os dois trocam presentes. Depois vem o 2, e assim por diante.

Se o número de pessoas for ímpar, o último grupo vira um **trio** com frase em três partes. No trio, A compra o presente de B, B compra o de C e C compra o de A.

Com menos de 20 duplas, o sorteio escolhe as frases mantendo a proporção do plano: cerca de 30% são do cotidiano, e elas ficam para o fim da festa.

## Surpresas na sala

- Cada pessoa cadastrada aparece com o próprio bonequinho e o primeiro nome em cima, junto com o Dorian, para todo mundo. A sala tem 9×9 pisos e cabe todo mundo com folga. O seu nome aparece em verde, e tocar num boneco faz ele acenar.
- Os bonecos interagem entre si: conversam com balõezinhos (coração, nota musical, risada, presente...) e batem as mãos. Quando tem festa, dançam juntos.
- **DJ:** quando alguém com "Felipe" e "Bressane" no nome se cadastra, ele chega com uma caixa de som grande e requebra até o chão. Todo mundo dança junto, mais tranquilo, e o Dorian comenta. Para trocar quem é o DJ, use a variável `DJ_NAMES` (nomes separados por vírgula).
- **Dorian:** o cadastro dele não cria um segundo boneco. Ele usa o Dorian oficial da sala, com a setinha verde no celular dele. Quem é reconhecido como Dorian fica na variável `DORIAN_NAMES`.
- **🎉 Modo festa:** o botão da tela inicial (e o 🎉 no topo) faz todo mundo pular, dançar e falar. Vale só para quem apertou. Com o som ligado, entra uma batida.

## Rodar no computador

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # testes do sorteio e da validação
```

Sem o Upstash, os dados ficam no arquivo `.data/match-dos-dados.json`. A senha do `/admin` vem de `ADMIN_PASSWORD` no `.env.local`. Se não houver `.env.local`, a senha é `natal`, mas só no computador.

## Publicar na Vercel

1. Entre na sua conta: `npx vercel login`
2. Dentro desta pasta, rode `npx vercel` e aceite as perguntas. Isso cria o projeto.
3. Crie o banco no painel da Vercel: abra o projeto, vá em **Storage → Create Database → Upstash for Redis**, escolha o plano **Free** e conecte ao projeto. Deixe o prefixo das variáveis no padrão.
4. Defina as variáveis em **Settings → Environment Variables**:
   - `ADMIN_PASSWORD`: senha do `/admin`. É obrigatória. Não coloque a senha no código, porque o repositório é público.
   - As datas e o local já estão no código (`src/lib/server.ts`). Só use estas variáveis se algo mudar: `EVENT_DEADLINE` (`domingo, 29/11`), `EVENT_DRAW` (`segunda, 30/11`), `EVENT_DATE` (`sexta, 11/12, a partir das 16h`) e `EVENT_PLACE` (`Outback · Shopping Eldorado`).

   Também dá para fazer pelo terminal: `npx vercel env add ADMIN_PASSWORD production`
5. Publique: `npx vercel --prod`
6. Abra `/admin`, entre com a senha, clique em **Copiar convite** e mande no grupo.

## Durante o evento (`/admin`)

- **Sortear agora** fecha o cadastro e forma os pares. Depois, use **Copiar aviso do sorteio** para avisar o grupo.
- **Modo festa** mostra os grupos na ordem, um por vez: a frase do A e, quando você tocar em revelar, quem completou.
- Se alguém se cadastrou depois do sorteio, use **Desfazer sorteio** e sorteie de novo. Os pares e as frases mudam, então avise o grupo.
- **Baixar CSV** gera uma planilha com código, nome, telefone, frase, pedido e para quem cada pessoa compra.
- **Apagar tudo** limpa os dados. Use depois da festa: a página promete apagar os dados.

## Onde mudar as coisas

| O quê | Arquivo |
| --- | --- |
| Frases | `src/lib/phrases.ts` |
| Falas do Dorian | `src/lib/dorian.ts` |
| Dorian e bonequinhos | `src/game/avatar.ts` |
| Sala, árvore e janela | `src/game/room.ts` |
| Cores | `src/game/palette.ts` |
| Valor do presente | `src/lib/server.ts` (`giftValue`) |

## Privacidade

- Telefone e pedido só aparecem no `/admin`. A página pública mostra só o primeiro nome e o bonequinho de cada pessoa.
- Cada pessoa só vê o próprio resultado, e o pedido de quem ela tirou aparece sem nome.
- Para ver o resultado em outro aparelho, a pessoa informa o telefone e o primeiro nome.
- A página fica fora dos buscadores (`robots`).
