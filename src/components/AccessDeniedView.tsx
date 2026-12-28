import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  LogOut,
  Send,
  XCircle,
} from 'lucide-react';
import { AccessRequestRecord } from '../types';

interface AccessDeniedViewProps {
  userEmail: string;
  userDisplayName: string;
  isRevoked: boolean;
  existingRequest: AccessRequestRecord | null;
  onSubmitRequest: (displayName: string, message: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackToLanding: () => void;
}

export const AccessDeniedView: React.FC<AccessDeniedViewProps> = ({
  userEmail,
  userDisplayName,
  isRevoked,
  existingRequest,
  onSubmitRequest,
  onSignOut,
  onBackToLanding,
}) => {
  const [nameInput, setNameInput] = useState(
    existingRequest?.displayName || userDisplayName || '',
  );
  const [messageInput, setMessageInput] = useState(existingRequest?.message || '');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (existingRequest) {
      setNameInput(existingRequest.displayName || userDisplayName || '');
      setMessageInput(existingRequest.message || '');
    }
  }, [existingRequest, userDisplayName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      await onSubmitRequest(nameInput, messageInput);
      setFeedback('Solicitação enviada ao administrador. Assim que aprovada, seu acesso será liberado automaticamente.');
    } catch {
      setFeedback('Não foi possível enviar a solicitação agora. Tente novamente em instantes.');
    } finally {
      setSubmitting(false);
    }
  };

  const status = existingRequest?.status ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#111318] dark:bg-[#0D0F13] dark:text-[#EEF1F6]">
      <header className="border-b border-[#E4E6EC] bg-[#F7F8FA]/90 dark:border-[#20242E] dark:bg-[#0D0F13]/90">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <span className="text-lg font-bold tracking-tight text-[#111318] dark:text-white whitespace-nowrap shrink-0">
            DISC × SPIN
          </span>

          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#525866] transition-colors hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:text-white whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar à apresentação
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#D8DCE4] bg-white px-3.5 py-2 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#E2E8F0] dark:hover:bg-[#1E232E] whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Trocar conta
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <section className="space-y-6 rounded-2xl border border-[#E4E6EC] bg-white p-6 dark:border-[#242933] dark:bg-[#15181E] sm:p-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
              <Lock className="h-4 w-4 text-[#B47610] dark:text-[#FBBF24]" />
              <span>{isRevoked ? 'Acesso suspenso' : 'Acesso aguardando autorização'}</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#111318] dark:text-[#F1F5F9]">
              {isRevoked
                ? 'Seu acesso está temporariamente suspenso'
                : 'Esta conta ainda não está autorizada'}
            </h1>
            <p className="text-sm leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
              Você entrou com <strong className="font-semibold text-[#111318] dark:text-[#F1F5F9]">{userEmail}</strong>.{' '}
              {isRevoked
                ? 'O administrador desativou a permissão desta conta. Fale com o responsável pela equipe para reativar seu acesso.'
                : 'O acesso ao painel DISC × SPIN é restrito a usuários autorizados pelo administrador.'}
            </p>
          </div>

          {!isRevoked && (
            <>
              <div className="h-px bg-[#E4E6EC] dark:bg-[#242933]" />

              {status === 'rejected' ? (
                <div className="flex items-start gap-3 rounded-xl border border-[#FECACA] bg-[#FDF2F2] p-4 text-sm text-[#7F1D1D] dark:border-[#7F1D1D] dark:bg-[#2A1618] dark:text-[#FCA5A5]">
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div className="space-y-1">
                    <div className="font-semibold">Solicitação não aprovada</div>
                    <p className="text-xs leading-relaxed">
                      Sua solicitação anterior não foi aprovada pelo administrador. Caso precise de acesso, entre em contato diretamente com o gestor responsável.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {status === 'pending' && (
                    <div className="flex items-start gap-3 rounded-xl border border-[#DCE1EA] bg-[#F7F9FC] p-4 text-xs text-[#333842] dark:border-[#2B3344] dark:bg-[#1A202C] dark:text-[#E2E8F0]">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#B47610] dark:text-[#FBBF24]" />
                      <div className="space-y-0.5">
                        <div className="font-semibold text-[#111318] dark:text-white">
                          Solicitação pendente de aprovação
                        </div>
                        <p className="leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                          Seu pedido já foi registrado. Você pode atualizar a mensagem abaixo enquanto aguarda — assim que o administrador aprovar, o app abrirá automaticamente.
                        </p>
                      </div>
                    </div>
                  )}

                  <label className="block space-y-1.5">
                    <span className="block text-xs font-medium text-[#525866] dark:text-[#94A3B8]">
                      Seu nome
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Ex.: Ana Paula Silva"
                      className="w-full rounded-xl border border-[#D8DCE4] bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#111318] outline-none transition-colors focus:border-[#111318] focus:bg-white dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#F1F5F9] dark:focus:border-[#94A3B8] dark:focus:bg-[#222836]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="block text-xs font-medium text-[#525866] dark:text-[#94A3B8]">
                      Equipe ou motivo do acesso (opcional)
                    </span>
                    <textarea
                      rows={3}
                      maxLength={300}
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      placeholder="Ex.: Executivo de contas — time comercial B2B"
                      className="w-full resize-y rounded-xl border border-[#D8DCE4] bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#111318] outline-none transition-colors focus:border-[#111318] focus:bg-white dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#F1F5F9] dark:focus:border-[#94A3B8] dark:focus:bg-[#222836]"
                    />
                  </label>

                  {feedback && (
                    <div className="flex items-start gap-2 rounded-xl border border-[#E4E6EC] bg-[#F4F6FA] px-3.5 py-2.5 text-xs text-[#111318] dark:border-[#2B3344] dark:bg-[#1A202C] dark:text-[#E2E8F0]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0E8A58] dark:text-[#34D399]" />
                      <span>{feedback}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#111318] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#272B36] disabled:opacity-50 dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap"
                    >
                      <Send className="h-4 w-4" />
                      {submitting
                        ? 'Enviando...'
                        : status === 'pending'
                          ? 'Atualizar solicitação'
                          : 'Solicitar acesso ao administrador'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
};
