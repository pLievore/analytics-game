// Frases do plano.md: 01–14 são de dados (70%), 15–20 são do cotidiano (30%).
// Para trocar uma frase, edite aqui. O sorteio guarda uma cópia do texto, então
// mudar depois do sorteio não altera o que as pessoas já receberam.

export type PhraseKind = 'dados' | 'cotidiano';

export interface PairPhrase {
  id: number;
  kind: PhraseKind;
  parts: [string, string];
}

export interface TrioPhrase {
  id: string;
  parts: [string, string, string];
}

export const PAIR_PHRASES: PairPhrase[] = [
  { id: 1, kind: 'dados', parts: ['🔑 Você é a Primary Key...', '❤️ ...porque sem você eu perco minha referência.'] },
  { id: 2, kind: 'dados', parts: ['🔗 Você é meu LEFT JOIN...', '🤝 ...porque mesmo sem correspondência você não me deixa para trás.'] },
  { id: 3, kind: 'dados', parts: ['📊 Você trouxe o dado...', '💡 ...e eu transformei em insight.'] },
  { id: 4, kind: 'dados', parts: ['☁️ Você joga os dados no Data Lake...', '🥇 ...e eu encontro você na camada Gold.'] },
  { id: 5, kind: 'dados', parts: ['⚙️ Você inicia meu pipeline...', '✅ ...e eu torço para você terminar com Success.'] },
  { id: 6, kind: 'dados', parts: ['🐍 Você abre o Python...', '☕ ...e eu providencio o café enquanto ele roda.'] },
  { id: 7, kind: 'dados', parts: ['🗄️ Você é minha tabela fato...', '💙 ...e eu sou a dimensão que faltava no seu modelo.'] },
  { id: 8, kind: 'dados', parts: ['🧹 Você encontrou as duplicidades...', '✨ ...e eu cheguei com o DISTINCT.'] },
  { id: 9, kind: 'dados', parts: ['📈 Você criou o indicador...', '🎯 ...e eu transformei em decisão.'] },
  { id: 10, kind: 'dados', parts: ['🧩 Você é meu SELECT...', '💘 ...e eu sou seu WHERE, porque escolhi você.'] },
  { id: 11, kind: 'dados', parts: ['🔄 Você faz o ETL...', '❤️ ...e eu faço nosso match carregar sem erro.'] },
  { id: 12, kind: 'dados', parts: ['🧠 Você criou o modelo preditivo...', '🔮 ...e eu prometi ao negócio que ele acerta. 😅'] },
  { id: 13, kind: 'dados', parts: ['🧮 Você fez o GROUP BY...', '🤝 ...e eu garanti que ninguém ficasse de fora.'] },
  { id: 14, kind: 'dados', parts: ['🚀 Você levou para PROD...', '🙏 ...e eu disse: "Por favor, não dá erro hoje."'] },
  { id: 15, kind: 'cotidiano', parts: ['📊 Você publicou o dashboard...', '👀 ...e eu perguntei: "Mas atualizou?"'] },
  { id: 16, kind: 'cotidiano', parts: ['📅 Você disse que a base estava atualizada...', '🔍 ...e eu fui conferir o MAX(dt_atualizacao).'] },
  { id: 17, kind: 'cotidiano', parts: ['😇 Você disse: "É só um ajuste simples..."', '🏃 ...e eu já abri uma nova sprint.'] },
  { id: 18, kind: 'cotidiano', parts: ['📉 Você falou: "No Excel está diferente..."', '😭 ...e nossa amizade foi testada nesse momento.'] },
  { id: 19, kind: 'cotidiano', parts: ['🙋 Você pediu "só mais um campinho..."', '🔗 ...e eu fiz mais quatro JOINs por você.'] },
  { id: 20, kind: 'cotidiano', parts: ['🔥 Você disse: "Em DEV funcionou!"', '🚒 ...e eu descobri isso em PROD.'] },
];

// Só entra quando o total de pessoas é ímpar: as três últimas formam um trio.
export const TRIO_PHRASES: TrioPhrase[] = [
  { id: 'T1', parts: ['🗄️ Você criou a tabela...', '🔗 ...eu fiz o JOIN sem olhar a chave...', '💥 ...e juntos duplicamos a base inteira! 😂'] },
  { id: 'T2', parts: ['📊 Você pediu o relatório pra ontem...', '🌙 ...eu virei a noite na query...', '📎 ...e eu perguntei: "Dá pra mandar em Excel?" 😅'] },
];
