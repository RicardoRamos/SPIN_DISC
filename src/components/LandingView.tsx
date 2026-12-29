import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Lock,
  LogIn,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { DISC_ORDER, DISC_PROFILES } from '../data/discSpinData';
import { BrandSettings, DiscKey } from '../types';
import { BrandMark } from './BrandMark';
import { DiscQuadrantSvg } from './DiscQuadrantSvg';

interface LandingViewProps {
  brand: BrandSettings;
  isDark: boolean;
  onToggleDark: () => void;
  onSignIn: () => Promise<void>;
  onTryFreeTasting: () => void;
  isSigningIn: boolean;
  authError: string | null;
  isAuthorizedSession?: boolean;
  onEnterApp?: () => void;
}

const STEP_BY_STEP_WORKFLOW = [
  {
    num: '01',
    tab: '1. Diagnóstico',
    title: 'Mapeie o cliente com 6 sinais reais',
    summary:
      'Antes da chamada (por áudios, WhatsApp ou e-mails) ou nos 3 primeiros minutos da reunião, marque os sinais que você realmente observou — nunca chute pelo cargo.',
    detail:
      'Com 3 sinais já surge uma leitura parcial no quadrante. Em caso de empate técnico, o app avisa e deixa você priorizar o comportamento que aparece na hora da decisão.',
  },
  {
    num: '02',
    tab: '2. Guia de Perfis',
    title: 'Calibre tom, ritmo e foco das perguntas',
    summary:
      'Abra o perfil identificado para revisar em 30 segundos os motivadores reais de compra, o estilo de comunicação e a intensidade (Alta, Média ou Baixa) de cada etapa da conversa.',
    detail:
      'Assim você evita o maior erro em reuniões comerciais: gastar tempo demais na fase errada ou usar argumentos que geram resistência naquele perfil.',
  },
  {
    num: '03',
    tab: '3. Matriz Comparativa',
    title: 'Compare perfis em reuniões mistas',
    summary:
      'Quando houver mais de um decisor na sala (ex.: um perfil direto e outro analítico) ou um cliente híbrido, use a matriz lado a lado para equilibrar a condução.',
    detail:
      'Enxergue rapidamente onde acelerar, onde aprofundar com evidências e qual erro evitar para não perder nenhum decisor durante a mesma chamada.',
  },
  {
    num: '04',
    tab: '4. Roteiro',
    title: 'Conduza ao vivo com Dicas Inteligentes e PDF',
    summary:
      'Com um clique no Diagnóstico, gere o roteiro calibrado, selecione 2 a 3 perguntas-chave por etapa e consulte trocas práticas de linguagem (“Em vez de dizer → Prefira dizer”).',
    detail:
      'Durante a reunião, marque o checklist de progresso, registre as respostas do cliente ao vivo e exporte o resumo estruturado em PDF A4 para o follow-up.',
  },
];

const ACCURACY_GOLDEN_RULES = [
  {
    num: '01',
    title: 'Avalie no contexto de compra',
    text: 'Observe como a pessoa age ao decidir negócios — alguém descontraído no café pode ser extremamente analítico na hora de aprovar um contrato.',
  },
  {
    num: '02',
    title: 'Use o 1º atrito como termômetro',
    text: 'A reação do cliente diante de uma dúvida, prazo ou objeção (sinal 04 do Diagnóstico) costuma ser o indicador mais fiel do perfil predominante.',
  },
  {
    num: '03',
    title: 'Desempate sob pressão',
    text: 'Se o ponto preto ficar perto do centro ou houver empate, priorize sempre a tendência que aparece quando o cliente precisa decidir ou assumir risco.',
  },
  {
    num: '04',
    title: 'Ajuste o ritmo antes do argumento',
    text: 'Combine velocidade e foco primeiro. Se o cliente mudar de postura no meio da reunião, troque o perfil no topo do Roteiro para recalibrar na hora.',
  },
];

const CORE_CAPABILITIES = [
  {
    num: 'Etapa 1',
    title: 'Diagnóstico Comportamental ao Vivo',
    description:
      'Questionário objetivo de 6 sinais observáveis com mapeamento instantâneo no quadrante comportamental, leitura de eixos e detecção transparente de empates.',
    span: 'lg:col-span-7',
  },
  {
    num: 'Etapa 2',
    title: 'Guia de Perfis e Condução',
    description:
      'Estude motivadores, estilo de comunicação e o fluxo completo de descoberta com variações de perguntas prontas para cada perfil.',
    span: 'lg:col-span-5',
  },
  {
    num: 'Etapa 3',
    title: 'Matriz Comparativa por Etapa',
    description:
      'Compare lado a lado onde concentrar energia em Situação, Problema, Implicação e Solução conforme o perfil do decisor e quais erros evitar em cada fase.',
    span: 'lg:col-span-5',
  },
  {
    num: 'Etapa 4',
    title: 'Roteiro de Reunião com Dicas Inteligentes e PDF',
    description:
      'Monte roteiros por cliente salvos na nuvem, consulte trocas práticas de linguagem em cada etapa, registre perguntas e respostas ao vivo e exporte em A4.',
    span: 'lg:col-span-7',
  },
];

export const LandingView: React.FC<LandingViewProps> = ({
  brand,
  isDark,
  onToggleDark,
  onSignIn,
  onTryFreeTasting,
  isSigningIn,
  authError,
  isAuthorizedSession = false,
  onEnterApp,
}) => {
  const [previewProfile, setPreviewProfile] = useState<DiscKey>('D');
  const activeProfile = DISC_PROFILES[previewProfile];

  const handlePrimaryAction = () => {
    if (isAuthorizedSession && onEnterApp) {
      onEnterApp();
      return;
    }
    void onSignIn();
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#111318] transition-colors duration-150 dark:bg-[#0D0F13] dark:text-[#EEF1F6]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E4E6EC] bg-[#F7F8FA]/90 backdrop-blur-md dark:border-[#20242E] dark:bg-[#0D0F13]/90">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-element brand mark */}
          <a
            href="#inicio"
            className="shrink-0 transition-opacity hover:opacity-85"
          >
            <BrandMark brand={brand} />
          </a>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav
            aria-label="Seções da apresentação"
            className="hidden items-center gap-6 md:flex"
          >
            <a
              href="#para-que-serve"
              className="py-1 text-sm font-medium text-[#525866] transition-colors hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Para que serve
            </a>
            <a
              href="#passo-a-passo"
              className="py-1 text-sm font-medium text-[#525866] transition-colors hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Passo a passo
            </a>
            <a
              href="#recursos"
              className="py-1 text-sm font-medium text-[#525866] transition-colors hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Recursos
            </a>
            <a
              href="#acesso"
              className="py-1 text-sm font-medium text-[#525866] transition-colors hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Acesso
            </a>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={handlePrimaryAction}
              className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg bg-[#111318] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B36] disabled:opacity-60 dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              {isAuthorizedSession ? (
                <>
                  Abrir aplicativo
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5" />
                  {isSigningIn ? 'Entrando...' : 'Entrar com Google'}
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="inicio" className="mx-auto w-full max-w-[1200px] flex-1 px-4 sm:px-6">
        {/* Hero Section: Proposition + Live Interactive DISC Preview */}
        <section className="grid grid-cols-1 items-stretch gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:py-20">
          <div className="flex flex-col justify-between gap-8 lg:col-span-6">
            <div className="space-y-5">
              <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                Guia Tático de Vendas Consultivas · Acesso restrito a usuários autorizados
              </p>
              <h1
                className="font-semibold tracking-tight text-[#111318] dark:text-[#F8FAFC] [text-wrap:balance]"
                style={{ fontSize: 'clamp(2.15rem, 4vw, 3.25rem)', lineHeight: 1.12 }}
              >
                Identifique o perfil do cliente e conduza reuniões sob medida.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                Uma ferramenta prática para equipes comerciais lerem o estilo de decisão de cada prospect em poucos minutos, calibrarem a intensidade das perguntas de Situação, Problema, Implicação e Solução e prepararem roteiros prontos para a chamada.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={handlePrimaryAction}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#111318] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#272B36] disabled:opacity-60 dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap shrink-0"
                >
                  {isAuthorizedSession ? (
                    <>
                      Ir para o painel
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" />
                      {isSigningIn ? 'Conectando conta...' : 'Entrar com conta Google'}
                    </>
                  )}
                </button>
                {!isAuthorizedSession && (
                  <button
                    type="button"
                    onClick={onTryFreeTasting}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D8DCE4] bg-white px-5 py-2.5 text-sm font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#E2E8F0] dark:hover:bg-[#1E232E] whitespace-nowrap shrink-0"
                  >
                    Testar diagnóstico grátis
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
                <a
                  href="#passo-a-passo"
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-[#525866] underline decoration-[#94A3B8]/60 underline-offset-4 transition-colors hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:text-white whitespace-nowrap"
                >
                  Ver passo a passo de uso
                  <ArrowDown className="h-3.5 w-3.5" />
                </a>
              </div>

              {authError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#FECACA] bg-[#FDF2F2] px-4 py-2.5 text-xs text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#2A1618] dark:text-[#FCA5A5]"
                >
                  {authError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2 font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span>4 perfis comportamentais</span>
                <span aria-hidden="true">·</span>
                <span>6 sinais de diagnóstico</span>
                <span aria-hidden="true">·</span>
                <span>Roteiros salvos por conta</span>
              </div>
            </div>
          </div>

          {/* Interactive Quadrant Preview Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E4E6EC] bg-white p-6 dark:border-[#242933] dark:bg-[#15181E] lg:col-span-6">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111318] dark:text-[#F1F5F9]">
                  Experimente o quadrante comportamental
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Clique em qualquer quadrante para ver como a abordagem muda
                </p>
              </div>
              <span className={`font-mono text-xs font-semibold ${activeProfile.colors.text}`}>
                Perfil {activeProfile.letra}
              </span>
            </div>

            <div className="my-3">
              <DiscQuadrantSvg
                selectedProfile={previewProfile}
                onSelectProfile={setPreviewProfile}
                isDark={isDark}
              />
            </div>

            <div className="space-y-2.5 border-t border-[#E4E6EC] pt-4 dark:border-[#242933]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-[#111318] dark:text-[#F1F5F9]">
                  {activeProfile.nomeCompleto}
                </span>
                <span className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {activeProfile.eixo} · {activeProfile.ritmo_geral}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#525866] dark:text-[#CBD5E1]">
                {activeProfile.comoLidar}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px] sm:grid-cols-4">
                {activeProfile.etapas.map((et) => (
                  <div
                    key={et.codigo}
                    className="rounded-lg bg-[#F4F6F9] px-2.5 py-1.5 dark:bg-[#1C2029]"
                  >
                    <div className="text-[#64748B] dark:text-[#94A3B8]">{et.tituloCurto}</div>
                    <div
                      className={`mt-0.5 font-semibold ${
                        et.nivelNumerico === 3
                          ? activeProfile.colors.text
                          : 'text-[#111318] dark:text-[#E2E8F0]'
                      }`}
                    >
                      {et.intensidade}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: Para que serve */}
        <section
          id="para-que-serve"
          className="scroll-mt-24 border-t border-[#E4E6EC] py-14 dark:border-[#20242E]"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                Para que serve
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[#111318] dark:text-[#F1F5F9] sm:text-3xl [text-wrap:balance]">
                O mesmo roteiro de perguntas não funciona para todos os decisores.
              </h2>
              <p className="text-[15px] leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                Um comprador de perfil <strong>Dominância (D)</strong> perde paciência com excesso de contexto, enquanto um perfil <strong>Conformidade (C)</strong> desconfia se você pular métricas e critérios técnicos. O app traduz o comportamento observado em uma estratégia de descoberta clara.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              {DISC_ORDER.map((k) => {
                const p = DISC_PROFILES[k];
                const highStages = p.etapas
                  .filter((et) => et.nivelNumerico === 3)
                  .map((et) => et.tituloCurto)
                  .join(' e ');
                return (
                  <article
                    key={k}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E4E6EC] bg-white p-5 dark:border-[#242933] dark:bg-[#15181E]"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">
                          <span className={`mr-1.5 font-mono font-bold ${p.colors.text}`}>
                            {p.letra}
                          </span>
                          {p.nomeCurto}
                        </h3>
                        <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {p.eixoCurto}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                        {p.resumo}
                      </p>
                    </div>
                    <div className="border-t border-[#E4E6EC] pt-3 font-mono text-[11px] text-[#525866] dark:border-[#242933] dark:text-[#94A3B8]">
                      Foco máximo nas etapas:{' '}
                      <strong className="font-semibold text-[#111318] dark:text-[#E2E8F0]">
                        {highStages}
                      </strong>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 2: Passo a passo completo para uma análise assertiva */}
        <section
          id="passo-a-passo"
          className="scroll-mt-24 border-t border-[#E4E6EC] py-14 dark:border-[#20242E]"
        >
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
              Passo a passo · Na mesma ordem do menu
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-[#111318] dark:text-[#F1F5F9] sm:text-3xl [text-wrap:balance]">
              Como usar o aplicativo em 4 etapas para uma análise assertiva.
            </h2>
            <p className="text-[15px] leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
              O menu do aplicativo segue a ordem exata da sua preparação comercial: comece pelo Diagnóstico antes ou no início da chamada e avance até o Roteiro pronto para conduzir ao vivo.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
            {STEP_BY_STEP_WORKFLOW.map((step) => (
              <article
                key={step.num}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E4E6EC] bg-white p-6 dark:border-[#242933] dark:bg-[#15181E]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 font-mono text-xs">
                    <span className="font-semibold tabular-nums text-[#111318] dark:text-[#F1F5F9]">
                      Passo {step.num}
                    </span>
                    <span className="text-[#64748B] dark:text-[#94A3B8]">
                      Aba: {step.tab}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#111318] dark:text-[#F1F5F9]">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#333842] dark:text-[#CBD5E1]">
                    {step.summary}
                  </p>
                </div>
                <p className="border-t border-[#E4E6EC] pt-3.5 text-xs leading-relaxed text-[#64748B] dark:border-[#242933] dark:text-[#94A3B8]">
                  {step.detail}
                </p>
              </article>
            ))}
          </div>

          {/* Two Axes Reading Guide */}
          <div className="mt-6 grid grid-cols-1 gap-5 rounded-2xl border border-[#E4E6EC] bg-white p-6 dark:border-[#242933] dark:bg-[#15181E] md:grid-cols-2">
            <div className="space-y-1.5">
              <div className="font-mono text-xs font-semibold text-[#111318] dark:text-[#F1F5F9]">
                Eixo vertical · Ativo × Reflexivo
              </div>
              <p className="text-sm leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                Mede o <strong>ritmo da conversa</strong>. Perfis <strong>Ativos (D e I)</strong> falam mais rápido, decidem com agilidade e preferem conversas dinâmicas. Perfis <strong>Reflexivos (S e C)</strong> escutam mais, analisam antes de responder e rejeitam pressão artificial.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="font-mono text-xs font-semibold text-[#111318] dark:text-[#F1F5F9]">
                Eixo horizontal · Tarefas × Pessoas
              </div>
              <p className="text-sm leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                Mede o <strong>foco da decisão</strong>. Perfis orientados a <strong>Tarefas (D e C)</strong> priorizam metas, ROI, processos e evidências objetivas. Perfis orientados a <strong>Pessoas (I e S)</strong> priorizam relacionamento, clima da equipe, reputação e segurança na transição.
              </p>
            </div>
          </div>

          {/* 4 Golden Rules for Higher Accuracy */}
          <div className="mt-6 rounded-2xl border border-[#E4E6EC] bg-white p-6 dark:border-[#242933] dark:bg-[#15181E]">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">
                4 regras de ouro para acertar a leitura do cliente
              </h3>
              <span className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                Boas práticas de campo
              </span>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {ACCURACY_GOLDEN_RULES.map((rule) => (
                <div key={rule.num} className="space-y-1.5">
                  <div className="font-mono text-xs font-semibold tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                    {rule.num}.
                  </div>
                  <div className="text-sm font-semibold text-[#111318] dark:text-[#F1F5F9]">
                    {rule.title}
                  </div>
                  <p className="text-xs leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                    {rule.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: Asymmetric Bento of Included Modules */}
        <section
          id="recursos"
          className="scroll-mt-24 border-t border-[#E4E6EC] py-14 dark:border-[#20242E]"
        >
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
              O que você encontra após entrar
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-[#111318] dark:text-[#F1F5F9] sm:text-3xl [text-wrap:balance]">
              Do diagnóstico inicial ao roteiro pronto para imprimir ou enviar.
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {CORE_CAPABILITIES.map((cap) => (
              <article
                key={cap.num}
                className={`rounded-2xl border border-[#E4E6EC] bg-white p-6 dark:border-[#242933] dark:bg-[#15181E] ${cap.span}`}
              >
                <div className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                  {cap.num}
                </div>
                <h3 className="mt-2 text-lg font-semibold text-[#111318] dark:text-[#F1F5F9]">
                  {cap.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                  {cap.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Section 4: Access Control Conversion Block */}
        <section
          id="acesso"
          className="scroll-mt-24 border-t border-[#E4E6EC] py-14 dark:border-[#20242E]"
        >
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#E4E6EC] bg-white p-8 dark:border-[#242933] dark:bg-[#15181E] md:flex-row md:items-center">
            <div className="max-w-xl space-y-2.5">
              <div className="flex items-center gap-2 font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                <ShieldCheck className="h-4 w-4 text-[#0E8A58] dark:text-[#34D399]" />
                <span>Controle de acesso por conta autorizada</span>
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#111318] dark:text-[#F1F5F9] [text-wrap:balance]">
                Acesso liberado para membros autorizados da equipe.
              </h2>
              <p className="text-sm leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                Experimente gratuitamente a etapa de <strong>Diagnóstico</strong> sem cadastro, ou entre com sua conta Google para solicitar liberação por etapa ou acesso completo ao Guia de Perfis, Matriz Comparativa e Roteiro com PDF.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2.5 shrink-0 md:items-end">
              <div className="flex flex-wrap items-center gap-2.5">
                {!isAuthorizedSession && (
                  <button
                    type="button"
                    onClick={onTryFreeTasting}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D8DCE4] bg-white px-4 py-2.5 text-sm font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#E2E8F0] dark:hover:bg-[#252B37] whitespace-nowrap shrink-0"
                  >
                    Testar diagnóstico grátis
                  </button>
                )}
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={handlePrimaryAction}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#111318] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#272B36] disabled:opacity-60 dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap shrink-0"
                >
                  {isAuthorizedSession ? (
                    <>
                      Acessar plataforma
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      {isSigningIn ? 'Entrando...' : 'Entrar com Google'}
                    </>
                  )}
                </button>
              </div>
              <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Diagnóstico aberto para degustação · Demais etapas por liberação
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="mt-auto border-t border-[#E4E6EC] dark:border-[#20242E]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#64748B] dark:text-[#94A3B8] sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#inicio"
              className="shrink-0 transition-opacity hover:opacity-85"
            >
              <BrandMark brand={brand} size="sm" />
            </a>
            <span aria-hidden="true">·</span>
            <span>Leitura Comportamental e Vendas Consultivas</span>
          </div>

          <button
            type="button"
            onClick={onToggleDark}
            className="inline-flex min-h-[34px] items-center gap-2 rounded-lg border border-[#D8DCE4] bg-white px-3 py-1.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#E2E8F0] dark:hover:bg-[#1E232E] whitespace-nowrap shrink-0"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5" />
                Tema claro
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                Tema escuro
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
};
