// Fullscreen Biblical Scroll data (1 Samuel 16-17) and campaign progression state machine
// with centralized isPaused state.

(() => {
  const TOTAL_STAGES = 3;

  const STAGE_SCROLLS = {
    1: {
      intro: {
        stageTag: 'Fase 1 · Belém de Judá',
        title: 'O Pastor de Belém',
        verse: 'O Senhor não vê como vê o homem: o homem vê a aparência, mas o Senhor vê o coração.',
        reference: '1 Samuel 16:7',
        buttonLabel: 'Proteger o rebanho',
      },
      outro: {
        stageTag: 'Fase 1 concluída · Rebanho em Paz',
        title: 'Do Urso e do Leão',
        verse: 'O Senhor, que me livrou das garras do leão e das garras do urso, me livrará das mãos deste filisteu.',
        reference: '1 Samuel 17:37',
        buttonLabel: 'Próxima fase · Estrada no Camelo',
      },
    },
    2: {
      intro: {
        stageTag: 'Fase 2 · Estrada ao Acampamento',
        title: 'A Mensagem Urgente',
        verse: 'Levantou-se, pois, Davi de madrugada, deixou as ovelhas com um guarda, carregou tudo e partiu, como Jessé lhe ordenara.',
        reference: '1 Samuel 17:20',
        buttonLabel: 'Cavalgar agora',
      },
      outro: {
        stageTag: 'Fase 2 concluída · Acampamento de Israel',
        title: 'Chegada à Frente de Batalha',
        verse: 'Davi deixou as coisas com o encarregado da bagagem, correu até a frente de batalha e saudou seus irmãos.',
        reference: '1 Samuel 17:22',
        buttonLabel: 'Próxima fase · Vale de Elá',
      },
    },
    3: {
      intro: {
        stageTag: 'Fase 3 · Vale de Elá',
        title: 'Cinco Pedras Lisas',
        verse: 'Tomou o seu cajado na mão, escolheu cinco pedras lisas do riacho, pô-las no alforje de pastor e se aproximou do filisteu.',
        reference: '1 Samuel 17:40',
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

  const STAGE_LABELS = {
    1: 'Fase 1 · Belém',
    2: 'Fase 2 · Estrada ao Acampamento',
    3: 'Fase 3 · Vale de Elá',
  };

  class CampaignFlow {
    constructor() {
      this.mode = 'title';
      this.stageId = 1;
      this.lastStats = null;
      this.isPaused = false;
    }

    normalizeStage(stageId) {
      const n = Number(stageId) || 1;
      if (n < 1) return 1;
      if (n > TOTAL_STAGES) return TOTAL_STAGES;
      return Math.floor(n);
    }

    currentStageLabel() {
      return STAGE_LABELS[this.stageId] || STAGE_LABELS[1];
    }

    canPause() {
      return this.mode === 'playing';
    }

    pause() {
      if (!this.canPause() || this.isPaused) return false;
      this.isPaused = true;
      return true;
    }

    resume() {
      if (!this.isPaused) return false;
      this.isPaused = false;
      return true;
    }

    togglePause() {
      if (this.isPaused) {
        this.resume();
        return false;
      }
      if (this.canPause()) {
        this.pause();
        return true;
      }
      return false;
    }

    returnToTitle() {
      this.isPaused = false;
      this.lastStats = null;
      this.mode = 'title';
      return this.mode;
    }

    beginStage(stageId) {
      this.stageId = this.normalizeStage(stageId);
      this.lastStats = null;
      this.isPaused = false;
      this.mode = 'intro_scroll';
      return this.mode;
    }

    currentScrollData() {
      const entry = STAGE_SCROLLS[this.stageId] || STAGE_SCROLLS[1];
      if (this.mode === 'outro_scroll') return entry.outro;
      return entry.intro;
    }

    confirmIntroScroll() {
      if (this.mode !== 'intro_scroll') return this.mode;
      this.isPaused = false;
      this.mode = 'intro_dialogue';
      return this.mode;
    }

    finishIntroDialogue() {
      if (this.mode !== 'intro_dialogue') return this.mode;
      this.isPaused = false;
      this.mode = 'playing';
      return this.mode;
    }

    reachStageGoal(stats) {
      if (this.mode !== 'playing' || this.isPaused) return this.mode;
      this.lastStats = stats || null;
      this.isPaused = false;
      this.mode = 'outro_dialogue';
      return this.mode;
    }

    finishOutroDialogue() {
      if (this.mode !== 'outro_dialogue') return this.mode;
      this.isPaused = false;
      this.mode = 'outro_scroll';
      return this.mode;
    }

    advanceAfterOutroScroll() {
      if (this.mode !== 'outro_scroll') return this.mode;
      this.isPaused = false;
      if (this.stageId < TOTAL_STAGES) {
        this.stageId += 1;
        this.lastStats = null;
        this.mode = 'intro_scroll';
      } else {
        this.stageId = 1;
        this.lastStats = null;
        this.mode = 'intro_scroll';
      }
      return this.mode;
    }

    replayCurrentStage() {
      this.lastStats = null;
      this.isPaused = false;
      this.mode = 'intro_scroll';
      return this.mode;
    }

    restartPlayingImmediate() {
      this.lastStats = null;
      this.isPaused = false;
      this.mode = 'playing';
      return this.mode;
    }
  }

  const root = typeof window !== 'undefined' ? window : globalThis;
  root.CaminhoDeserto = root.CaminhoDeserto || {};
  root.CaminhoDeserto.TOTAL_STAGES = TOTAL_STAGES;
  root.CaminhoDeserto.STAGE_SCROLLS = STAGE_SCROLLS;
  root.CaminhoDeserto.STAGE_LABELS = STAGE_LABELS;
  root.CaminhoDeserto.CampaignFlow = CampaignFlow;
})();
