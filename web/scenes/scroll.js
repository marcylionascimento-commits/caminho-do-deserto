// Fullscreen Biblical Scroll data (1 Samuel 17) and campaign progression state machine.

(() => {
  const TOTAL_STAGES = 3;

  const STAGE_SCROLLS = {
    1: {
      intro: {
        stageTag: 'Fase 1 · Belém ao Oásis',
        title: 'A Missão no Deserto',
        verse: 'Levantou-se, pois, Davi de madrugada, deixou as ovelhas com um guarda, carregou tudo e partiu, como Jessé lhe ordenara.',
        reference: '1 Samuel 17:20',
        buttonLabel: 'Começar jornada',
      },
      outro: {
        stageTag: 'Fase 1 concluída · Oásis',
        title: 'Águas de Repouso',
        verse: 'Guia-me mansamente a águas tranquilas. Refrigera a minha alma; guia-me pelas veredas da justiça.',
        reference: 'Salmos 23:2–3',
        buttonLabel: 'Próxima fase · Cidade Antiga',
      },
    },
    2: {
      intro: {
        stageTag: 'Fase 2 · Cidade Antiga',
        title: 'A Mensagem Urgente',
        verse: 'Davi deixou as coisas com o encarregado da bagagem, correu até a frente de batalha e saudou seus irmãos.',
        reference: '1 Samuel 17:22',
        buttonLabel: 'Cavalgar agora',
      },
      outro: {
        stageTag: 'Fase 2 concluída · Acampamento de Israel',
        title: 'Palavra de Coragem',
        verse: 'O Senhor, que me livrou das garras do leão e das garras do urso, me livrará das mãos deste filisteu.',
        reference: '1 Samuel 17:37',
        buttonLabel: 'Próxima fase · Vale de Elá',
      },
    },
    3: {
      intro: {
        stageTag: 'Fase 3 · Vale de Elá',
        title: 'Diante do Gigante',
        verse: 'Tu vens contra mim com espada, lança e dardo; mas eu vou contra ti em nome do Senhor dos Exércitos.',
        reference: '1 Samuel 17:45',
        buttonLabel: 'Entrar no vale',
      },
      outro: {
        stageTag: 'Jornada concluída · Vitória',
        title: 'A Batalha é do Senhor',
        verse: 'E toda esta assembleia saberá que não é por espada nem por lança que o Senhor salva; pois a batalha é do Senhor.',
        reference: '1 Samuel 17:47',
        buttonLabel: 'Jogar novamente desde a Fase 1',
      },
    },
  };

  class CampaignFlow {
    constructor() {
      this.mode = 'title';
      this.stageId = 1;
      this.lastStats = null;
    }

    normalizeStage(stageId) {
      const n = Number(stageId) || 1;
      if (n < 1) return 1;
      if (n > TOTAL_STAGES) return TOTAL_STAGES;
      return Math.floor(n);
    }

    beginStage(stageId) {
      this.stageId = this.normalizeStage(stageId);
      this.lastStats = null;
      this.mode = 'intro_scroll';
      return this.mode;
    }

    confirmIntroScroll() {
      if (this.mode !== 'intro_scroll') return this.mode;
      this.mode = 'intro_dialogue';
      return this.mode;
    }

    finishIntroDialogue() {
      if (this.mode !== 'intro_dialogue') return this.mode;
      this.mode = 'playing';
      return this.mode;
    }

    reachStageGoal(stats) {
      if (this.mode !== 'playing') return this.mode;
      this.lastStats = stats || null;
      this.mode = 'outro_dialogue';
      return this.mode;
    }

    finishOutroDialogue() {
      if (this.mode !== 'outro_dialogue') return this.mode;
      this.mode = 'outro_scroll';
      return this.mode;
    }

    advanceAfterOutroScroll() {
      if (this.mode !== 'outro_scroll') return this.mode;
      if (this.stageId < TOTAL_STAGES) {
        this.stageId += 1;
        this.lastStats = null;
        this.mode = 'intro_scroll';
        return this.mode;
      }
      this.stageId = 1;
      this.lastStats = null;
      this.mode = 'intro_scroll';
      return 'campaign_complete';
    }

    replayCurrentStage() {
      this.lastStats = null;
      this.mode = 'intro_scroll';
      return this.mode;
    }

    restartPlayingImmediate(stageId) {
      this.stageId = this.normalizeStage(stageId);
      this.lastStats = null;
      this.mode = 'playing';
      return this.mode;
    }

    currentScrollData() {
      const stage = STAGE_SCROLLS[this.stageId] || STAGE_SCROLLS[1];
      if (this.mode === 'intro_scroll') {
        return { kind: 'intro', stageId: this.stageId, ...stage.intro, stats: null };
      }
      if (this.mode === 'outro_scroll') {
        return {
          kind: 'outro',
          stageId: this.stageId,
          isFinal: this.stageId === TOTAL_STAGES,
          ...stage.outro,
          stats: this.lastStats,
        };
      }
      return null;
    }
  }

  const root = (typeof window !== 'undefined' ? window : globalThis);
  root.CaminhoDeserto = root.CaminhoDeserto || {};
  root.CaminhoDeserto.TOTAL_STAGES = TOTAL_STAGES;
  root.CaminhoDeserto.STAGE_SCROLLS = STAGE_SCROLLS;
  root.CaminhoDeserto.CampaignFlow = CampaignFlow;
})();
