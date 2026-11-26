// Falas do Dorian: português com sotaque francês e o bordão dele, "desáfios".
// {nome} e {codigo} são trocados na hora.

export type DorianMoment =
  | 'welcome'
  | 'start'
  | 'edit'
  | 'wish'
  | 'look'
  | 'registered'
  | 'waiting'
  | 'drawDone'
  | 'result'
  | 'resultTip'
  | 'closed'
  | 'late'
  | 'lookup'
  | 'notFound'
  | 'error'
  | 'tap'
  | 'tapSpam'
  | 'dj'
  | 'party'
  | 'crazy'
  | 'crazyOff'
  | 'boss';

export const DORIAN_LINES: Record<DorianMoment, string[]> = {
  welcome: [
    'Bonjourr, mon ami! Bem-vindô ao JOIN dos Dadôs! 🎄',
    'Ohlala, mais uma pessoa na festa! Este ano tivemos muitos desáfios... e agorra tem mais um!',
    'Bonjourr! Eu sou o Dorian, chefe da Analytics. Aperrte INICIAR, allez!',
    'Bonjourr! O cadastrro vai até {prazo}. Não deixe parra a última hora, hein? Desáfio!',
  ],
  start: [
    'Très bien! Prrimeirro o cadastrro: nome, telefone e o prresente que você quer ganharr.',
    'Allez, allez! Prreencha tudo. Dado incompleto é um grrande desáfio!',
  ],
  edit: ['Pode mudarr seu pedido até o sorteio, {nome}. Depois, c\'est fini!'],
  wish: [
    'Seja específico: tamanho, corr, modelo... Senão vira um desáfio parra quem te pegou!',
    'Até cem rreais, hein? Non, non, não é parra estourrar o budget!',
  ],
  look: [
    'Monte seu bonequinho! O meu já está magnifique, c\'est évident.',
    'Escolha bem o cabelo. Igual ao meu ninguém consegue, mas tudo bem.',
  ],
  registered: [
    'Voilà, {nome}! Você está na festa. Agorra é esperrar o sorteio.',
    'Merci, {nome}! O sorteio é {sorteio}. Paciência também é um desáfio!',
  ],
  waiting: [
    'Ainda falta gente... Cadê o pessoal da Analytics? Desáfio!',
    'Enquanto isso, já conferriu o MAX(dt_atualizacao)?',
    'Non, non! Não conte o que você pediu. É surrpresa!',
    'O sorteio é {sorteio}. Fique de olho no grupo, mon ami!',
    'Já tomou seu café? O Python ainda está rrodando.',
  ],
  drawDone: ['Atençon! O sorteio saiu! Voilà a sua frase, {nome}! 🎉'],
  result: ['Voilà, {nome}! Você é o {codigo}! Agorra o desáfio: descobrrir quem completa sua frase.'],
  resultTip: [
    'Lembrre: não vale perguntar só o número! C\'est interdit!',
    'Comprre o prresente com carinho. Até cem rreais, hein?',
    'Na festa vamos em orrdem: 1, 2, 3... Prreparre sua voz, mon ami!',
    'Guarrde segrredo! Ninguém pode saber o que você vai darr.',
    'A festa é {festa}, no Outback. Não se atrrase, hein!',
  ],
  closed: ['Ohlala... o sorteio já foi feito! Se você não se cadastrou, fale com a organizaçon.'],
  late: ['Hmm, você entrou depois do sorteio, {nome}. Fale com a organizaçon, ela resolve esse desáfio.'],
  lookup: ['Esqueceu? Pas de problème! Digite seu telefone e seu prrimeirro nome.'],
  notFound: ['Hmm... não achei você na minha base. Confirra o telefone e o nome, s\'il vous plaît.'],
  error: ['Ohlala, deu errô aqui. Tente de novo, s\'il vous plaît.'],
  tap: [
    'Desáfios! Muitos desáfios!',
    'Em DEV funcionou? Ohlala... vamos verr em PROD.',
    'Quem fez JOIN sem chave? Isso é um grrande desáfio!',
    'No Excel está diferrente? Non, non, non!',
    'Sem dado limpo não tem Natal. C\'est la vie.',
    'Eu prrometi ao negócio que o modelo acerrta. Desáfio!',
    'Joyeux Noël, mon ami! Feliz Natál!',
    'Só mais um campinho? Mais quatrro JOINs, voilà.',
    'O dashboard atualizou? Hmm... desáfio.',
    'Vamos parra o Outback! Mas antes, o desáfio.',
    'Meta do ano: zerro errô em PROD. Grrande desáfio!',
    'Você me cutucou? Isso vai parra o backlog.',
  ],
  tapSpam: ['Ohlala, assim você derruba meu pipeline!', 'Calma, mon ami! Eu não sou botão de refrresh!'],
  // o DJ da festa (Felipe Bressane) chegou com a caixa de som
  dj: [
    'Ohlala! O {dj} chegou com a caixa de som! Agorra é festa, mon ami!',
    'Mon Dieu, {dj}! Isso sim é um desáfio: rrequebrar até o chão!',
  ],
  party: [
    'Allez, {dj}! Aumenta o som! Todo mundo dançando!',
    'O {dj} não parra! Isso não estava no backlog...',
    'Desáfio do dia: dançar igual ao {dj}. Impossible!',
  ],
  // modo festa ligado pelo botão
  crazy: [
    'Ohlala! Modo festa ativado! Todo mundo dançando!',
    'Mon Dieu, que festa! Isso sim é um desáfio!',
    'Allez, allez! Até o chão, mon ami!',
    'Isso não estava no backlog... mas eu aprovo!',
  ],
  crazyOff: ['Ufa! Acabou a festa... por enquanto. Voltem ao trrabalho! 😄'],
  // o próprio Dorian acabou de se cadastrar
  boss: [
    'Voilà! Eu mesmo me cadastrrei. O chefe também quer prresente, mon ami! 🎁',
    'Merci, merci! Agorra eu sou o Dorian da sala e da festa. Desáfio duplo!',
  ],
};

export function dorianLine(moment: DorianMoment, vars: Record<string, string> = {}, avoid = ''): string {
  const list = DORIAN_LINES[moment];
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && list[i] === avoid) i = (i + 1) % list.length;
  return list[i].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
}
