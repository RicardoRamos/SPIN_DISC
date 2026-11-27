import { DISC_PROFILES } from './discSpinData';
import {
  ContextualSmartTip,
  DiscKey,
  SmartStageTip,
  SpinCode,
} from '../types';

export const SMART_STAGE_TIPS: Record<DiscKey, Record<SpinCode, SmartStageTip>> = {
  D: {
    S: {
      tomDeVoz:
        'Rápido, objetivo e executivo. Mostre que você pesquisou antes e confirme apenas os números centrais.',
      aberturaSugerida:
        'Para ir direto ao que importa na {{empresa}}, quero confirmar em 2 minutos qual indicador pesa mais hoje na sua meta.',
      trocaDeLinguagem: {
        evitarFrase: 'Pode me contar toda a história de como vocês começaram e como o time trabalha hoje?',
        usarFrase: 'Entre as metas deste trimestre, qual resultado comercial você precisa destravar primeiro?',
      },
      palavrasChave: ['meta', 'resultado', 'velocidade', 'prioridade'],
      sinalDeAjuste:
        'Se o cliente responder com frases curtas ou olhar o relógio, pule perguntas de contexto e avance imediatamente para Problema.',
    },
    P: {
      tomDeVoz:
        'Direto e incisivo, focando exclusivamente nos gargalos que travam receita, margem ou autonomia.',
      aberturaSugerida:
        'Olhando para a operação da {{empresa}}, onde hoje o processo está freando a velocidade de fechamento?',
      trocaDeLinguagem: {
        evitarFrase: 'Quais pequenos incômodos aparecem no dia a dia da operação?',
        usarFrase: 'Qual gargalo hoje está custando mais tempo ou receita direta para o seu time?',
      },
      palavrasChave: ['gargalo', 'atraso', 'faturamento', 'eficiência'],
      sinalDeAjuste:
        'Quando ele nomear um obstáculo concreto, não mude de assunto — aprofunde na causa que mais impacta o caixa.',
    },
    I: {
      tomDeVoz:
        'Firme e orientado a impacto financeiro. Traduza o problema em custo de oportunidade, tempo perdido ou perda de mercado.',
      aberturaSugerida:
        'Se esse gargalo continuar no ritmo atual na {{empresa}}, quanto isso representa em meta não capturada no trimestre?',
      trocaDeLinguagem: {
        evitarFrase: 'Você não acha que isso acaba deixando o clima da equipe um pouco desgastado?',
        usarFrase: 'Quanto esse retrabalho está drenando em faturamento perdido ou margem a cada trimestre?',
      },
      palavrasChave: ['ROI', 'custo da inação', 'margem', 'competitividade'],
      sinalDeAjuste:
        'Use números reais fornecidos pelo próprio decisor; se ele confirmar a conta, já existe urgência suficiente para avançar.',
    },
    N: {
      tomDeVoz:
        'Assertivo e focado em ganho rápido e controle. Apresente a visão de resultado antes de entrar em detalhes operacionais.',
      aberturaSugerida:
        'Eliminando esse bloqueio já nos próximos 60 dias, qual frente de crescimento você priorizaria na {{empresa}}?',
      trocaDeLinguagem: {
        evitarFrase: 'Deixa eu explicar cada etapa técnica de como nossa implantação funciona por dentro.',
        usarFrase: 'Com esse ganho rodando em 60 dias, qual meta trimestral fica destravada primeiro?',
      },
      palavrasChave: ['ganho rápido', 'autonomia', 'retorno', 'decisão'],
      sinalDeAjuste:
        'Ao fechar a etapa, ofereça 2 opções claras de próximo passo para preservar a sensação de controle do decisor.',
    },
  },

  I: {
    S: {
      tomDeVoz:
        'Enérgico, caloroso e conversacional. Comece valorizando conquistas e abra espaço para o cliente compartilhar sua visão.',
      aberturaSugerida:
        '{{saudacao}}Acompanhei o momento da {{empresa}} e queria ouvir de você: o que hoje mais te dá orgulho na entrega de vocês?',
      trocaDeLinguagem: {
        evitarFrase: 'Preciso preencher um diagnóstico inicial de 8 campos sobre o seu processo atual.',
        usarFrase: 'O que hoje mais diferencia a experiência que vocês entregam aos clientes?',
      },
      palavrasChave: ['visão', 'destaque', 'experiência', 'energia'],
      sinalDeAjuste:
        'Demonstre entusiasmo genuíno nas histórias dele e use um gancho do que ele contou para conduzir à próxima etapa sem cortes bruscos.',
    },
    P: {
      tomDeVoz:
        'Leve e construtivo, enquadrando problemas como atritos que roubam tempo criativo ou limitam o brilho da marca.',
      aberturaSugerida:
        'Dentro dessa rotina acelerada na {{empresa}}, o que hoje mais puxa o freio de mão da equipe ou cansa no dia a dia?',
      trocaDeLinguagem: {
        evitarFrase: 'Onde a sua equipe está falhando e gerando erros internos no processo?',
        usarFrase: 'Qual parte da rotina manual hoje mais trava a energia do time para encantar o cliente?',
      },
      palavrasChave: ['atrito', 'experiência', 'ritmo', 'potencial'],
      sinalDeAjuste:
        'Se o tom da conversa esfriar ou ficar defensivo, tire o foco de erros internos e volte para o impacto na experiência do cliente.',
    },
    I: {
      tomDeVoz:
        'Breve e positivo. Mostre a consequência na imagem e nas oportunidades sem prolongar cenários negativos.',
      aberturaSugerida:
        'Pensando em como o mercado percebe a {{empresa}}, que oportunidades de destaque vocês acabam deixando na mesa por causa disso?',
      trocaDeLinguagem: {
        evitarFrase: 'Vamos listar todos os riscos críticos e perdas acumuladas caso nada seja feito este ano.',
        usarFrase: 'Como esse gargalo afeta a percepção dos clientes e as indicações que vocês poderiam gerar?',
      },
      palavrasChave: ['reputação', 'reconhecimento', 'oportunidade', 'mercado'],
      sinalDeAjuste:
        'Mantenha esta etapa curta (1 pergunta direta); assim que ele reconhecer o impacto na marca, migre para Solução.',
    },
    N: {
      tomDeVoz:
        'Inspirador e visual. Ajude o cliente a imaginar o cenário ideal, o reconhecimento interno e os novos projetos possíveis.',
      aberturaSugerida:
        'Imagina isso rodando de forma fluida na {{empresa}}: que iniciativa inovadora você tiraria do papel primeiro?',
      trocaDeLinguagem: {
        evitarFrase: 'Nossa solução reduz o desvio padrão operacional conforme os parâmetros padrão.',
        usarFrase: 'Se isso rodasse no automático, que história de resultado você gostaria de apresentar para o mercado em 90 dias?',
      },
      palavrasChave: ['transformação', 'referência', 'inovação', 'protagonismo'],
      sinalDeAjuste:
        'Quando ele começar a descrever o futuro com entusiasmo, valide a visão dele e proponha um próximo passo leve e colaborativo.',
    },
  },

  S: {
    S: {
      tomDeVoz:
        'Calmo, empático e sem pressa. Escute com atenção genuína e reconheça o valor do que a equipe já construiu.',
      aberturaSugerida:
        '{{saudacao}}Antes de sugerir qualquer melhoria, quero entender com calma o que hoje funciona bem na rotina da {{empresa}}.',
      trocaDeLinguagem: {
        evitarFrase: 'Vamos direto aos pontos fracos do seu fluxo atual para mudarmos isso logo.',
        usarFrase: 'O que hoje funciona bem no dia a dia da equipe que vocês fazem questão de preservar?',
      },
      palavrasChave: ['rotina', 'equipe', 'confiança', 'continuidade'],
      sinalDeAjuste:
        'Evite interromper pausas reflexivas; dar 2 segundos extras de silêncio costuma revelar os pontos mais importantes.',
    },
    P: {
      tomDeVoz:
        'Acolhedor e livre de julgamentos. Trate os gargalos como sobrecarga do processo, nunca como falha das pessoas.',
      aberturaSugerida:
        'Nesse fluxo que você descreveu na {{empresa}}, onde o time sente mais retrabalho ou pressão desnecessária na semana?',
      trocaDeLinguagem: {
        evitarFrase: 'Quem está deixando a peteca cair nessa etapa do atendimento?',
        usarFrase: 'Em qual momento da rotina a equipe acaba ficando sobrecarregada por tarefas repetitivas?',
      },
      palavrasChave: ['alívio', 'sobrecarga', 'apoio', 'harmonia'],
      sinalDeAjuste:
        'Valide o esforço da equipe antes de explorar qualquer gargalo; se ele hesitar, reforce que o objetivo é simplificar a rotina.',
    },
    I: {
      tomDeVoz:
        'Suave e hipotético. Explore cenários futuros de volume ou crescimento sem usar gatilhos de medo ou urgência artificial.',
      aberturaSugerida:
        'Olhando com tranquilidade para os próximos meses na {{empresa}}, como a equipe absorveria um aumento de 30% na demanda?',
      trocaDeLinguagem: {
        evitarFrase: 'Se vocês não resolverem isso nesta semana, a operação vai colapsar no próximo mês.',
        usarFrase: 'Quando o volume cresce ou alguém precisa se ausentar, como isso impacta a tranquilidade da entrega?',
      },
      palavrasChave: ['estabilidade', 'previsibilidade', 'sustentabilidade', 'equilíbrio'],
      sinalDeAjuste:
        'Se notar desconforto ou silêncio defensivo, reduza a pressão e mova a conversa para como uma transição segura funcionaria.',
    },
    N: {
      tomDeVoz:
        'Seguro, estruturado e passo a passo. Reforce suporte próximo, adaptação gradual e zero ruptura para o time.',
      aberturaSugerida:
        'Que formato de acompanhamento inicial deixaria você e a equipe da {{empresa}} totalmente seguros nessa transição?',
      trocaDeLinguagem: {
        evitarFrase: 'Podemos virar a chave de todo o processo na segunda-feira com uma mudança total.',
        usarFrase: 'Como seria a rotina se a implantação fosse guiada passo a passo, com suporte próximo em cada fase?',
      },
      palavrasChave: ['segurança', 'transição guiada', 'suporte', 'previsibilidade'],
      sinalDeAjuste:
        'Confirme quem mais precisa participar da validação interna e ofereça material claro para ele compartilhar com o time.',
    },
  },

  C: {
    S: {
      tomDeVoz:
        'Estruturado, preciso e respeitoso. Use termos exatos, confirme escopo e demonstre domínio técnico desde o início.',
      aberturaSugerida:
        'Para ser preciso na análise para a {{empresa}}, gostaria de mapear primeiro quais métricas e critérios vocês utilizam hoje.',
      trocaDeLinguagem: {
        evitarFrase: 'Mais ou menos como vocês sentem que os resultados estão indo hoje?',
        usarFrase: 'Quais indicadores de conversão e critérios de qualidade vocês auditam hoje em cada etapa?',
      },
      palavrasChave: ['critérios', 'métricas', 'escopo', 'consistência'],
      sinalDeAjuste:
        'Anote os termos técnicos e números exatos que ele usar; repetir a mesma terminologia eleva imediatamente sua credibilidade.',
    },
    P: {
      tomDeVoz:
        'Analítico e baseado em evidências. Busque causas-raiz mensuráveis, desvios de processo e falhas de rastreabilidade.',
      aberturaSugerida:
        'Nos relatórios atuais da {{empresa}}, onde aparecem com mais frequência divergências, perdas ou falta de rastreabilidade?',
      trocaDeLinguagem: {
        evitarFrase: 'Geralmente todo mundo nessa área sofre com bastante desorganização, certo?',
        usarFrase: 'Qual variável do processo atual apresenta hoje maior margem de erro ou retrabalho mensurável?',
      },
      palavrasChave: ['causa-raiz', 'precisão', 'rastreabilidade', 'desvio'],
      sinalDeAjuste:
        'Se não souber um detalhe técnico na hora, nunca improvise — anote o ponto e comprometa-se a enviar a comprovação documentada.',
    },
    I: {
      tomDeVoz:
        'Lógico e quantitativo. Conecte a falha a impactos concretos em custo de aquisição, previsibilidade de orçamento ou compliance.',
      aberturaSugerida:
        'Considerando essa margem de erro na {{empresa}}, qual impacto percentual ela gera hoje no custo de aquisição ou na projeção?',
      trocaDeLinguagem: {
        evitarFrase: 'Com certeza vocês estão perdendo muito dinheiro com isso todos os meses.',
        usarFrase: 'Quanto essa imprecisão nos dados distorce hoje a previsão de receita ou a alocação do orçamento?',
      },
      palavrasChave: ['impacto percentual', 'previsibilidade', 'auditoria', 'evidência'],
      sinalDeAjuste:
        'Trabalhe com hipóteses conservadoras e fórmulas claras; projeções exageradas reduzem a confiança do perfil C.',
    },
    N: {
      tomDeVoz:
        'Objetivo, metódico e focado em controle e qualidade. Conecte a solução a dados confiáveis, SLA e validação prática.',
      aberturaSugerida:
        'Com esses indicadores estruturados e auditáveis na {{empresa}}, que decisão você passaria a tomar com mais segurança?',
      trocaDeLinguagem: {
        evitarFrase: 'Pode confiar que nosso método resolve tudo de forma simples e garantida.',
        usarFrase: 'Qual evidência técnica ou critério de piloto validaria com segurança a adoção dessa metodologia?',
      },
      palavrasChave: ['controle', 'metodologia', 'validação', 'SLA'],
      sinalDeAjuste:
        'Respeite o tempo de análise pós-reunião: combine envio da documentação técnica e agende uma data objetiva de retorno.',
    },
  },
};

export function getContextualSmartTip(params: {
  profileKey: DiscKey;
  stageCode: SpinCode;
  clientName: string;
  company: string;
  selectedQuestionsCount: number;
  hasCustomQuestion: boolean;
}): ContextualSmartTip {
  const {
    profileKey,
    stageCode,
    clientName,
    company,
    selectedQuestionsCount,
    hasCustomQuestion,
  } = params;

  const base = SMART_STAGE_TIPS[profileKey][stageCode];
  const profile = DISC_PROFILES[profileKey];
  const etapa = profile.etapas.find((e) => e.codigo === stageCode);
  const totalQuestions = selectedQuestionsCount + (hasCustomQuestion ? 1 : 0);

  const firstName = clientName.trim().split(/\s+/)[0] || '';
  const hasRealClientName =
    firstName.length > 0 &&
    !/^(reunião|novo|diagnóstico)$/i.test(firstName);
  const companyLabel = company.trim() || 'sua empresa';
  const saudacao = hasRealClientName ? `${firstName}, ` : '';

  const aberturaSugerida = base.aberturaSugerida
    .replace(/\{\{empresa\}\}/g, companyLabel)
    .replace(/\{\{saudacao\}\}/g, saudacao);

  let alertaContexto: string | null = null;

  if (etapa) {
    if (etapa.nivelNumerico === 1 && totalQuestions > 2) {
      alertaContexto = `Etapa de intensidade Baixa para ${profile.nomeCurto}: você marcou ${totalQuestions} perguntas — considere manter apenas 1 ou 2 essenciais para preservar o ritmo ideal.`;
    } else if (etapa.nivelNumerico === 3 && totalQuestions === 0) {
      alertaContexto = `Etapa de intensidade Alta para ${profile.nomeCurto}: selecione pelo menos 1 ou 2 perguntas para explorar bem esta fase decisiva.`;
    } else if (profileKey === 'D' && stageCode === 'S' && totalQuestions >= 2) {
      alertaContexto = `Para o perfil D, mantenha Situação enxuta (até 1–2 perguntas rápidas) e avance logo para Problema e Implicação.`;
    } else if (profileKey === 'C' && totalQuestions === 1 && etapa.nivelNumerico === 3) {
      alertaContexto = `Perfil C valoriza profundidade analítica nesta etapa — vale incluir uma segunda pergunta de validação técnica ou métrica.`;
    }
  }

  return {
    ...base,
    aberturaSugerida,
    alertaContexto,
  };
}
