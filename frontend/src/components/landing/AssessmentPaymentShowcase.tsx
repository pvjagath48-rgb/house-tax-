import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  CreditCard,
  Download,
  FileCheck2,
  Lock,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  animateProgressLine,
  revealImageFrame,
  revealMaskedText,
  revealOnScroll,
} from '../../animations/gsap';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { PageContainer, Section } from '../layout/PageContainer';
import { OutlineButton, PrimaryButton } from '../ui/Button';

const ASSESSMENT_PIPELINE = [
  { step: '01', label: 'Built-Up Area', formula: '2,450 sq.ft × ₹3.00', amount: '₹7,350.00' },
  { step: '02', label: 'Land Valuation', formula: '3,600 sq.ft × ₹0.60', amount: '₹2,160.00' },
  { step: '03', label: 'Compliance Rebate', formula: '5.0% Early Filing', amount: '-₹475.50' },
  { step: '04', label: 'Net Tax Payable', formula: 'Server-Verified Rule v2.4', amount: '₹9,034.50' },
] as const;

const RECEIPT_STACK = [
  {
    id: 'RCPT-2024-00198',
    year: 'FY 2024–25',
    amount: '₹8,420.00',
    method: 'UPI · Verified',
    date: '14 May 2024',
    offsetClass: 'lg:translate-x-10 lg:-translate-y-8 lg:scale-[0.94] opacity-55',
  },
  {
    id: 'RCPT-2025-00412',
    year: 'FY 2025–26',
    amount: '₹8,790.00',
    method: 'Razorpay · NetBanking',
    date: '09 May 2025',
    offsetClass: 'lg:translate-x-5 lg:-translate-y-4 lg:scale-[0.97] opacity-80',
  },
  {
    id: 'RCPT-2026-00841',
    year: 'FY 2026–27',
    amount: '₹9,034.50',
    method: 'Razorpay · HMAC Verified',
    date: '02 May 2026',
    offsetClass: 'relative z-10 border-[var(--color-lime)]/45 shadow-[var(--shadow-elevated)]',
  },
] as const;

export function AssessmentPaymentShowcase() {
  const containerRef = useRef<HTMLDivElement>(null);
  const calcRailRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const textCtx = revealMaskedText(el.querySelectorAll('.experience-mask'), {
      trigger: el,
      stagger: 0.08,
    });
    const frameCtx = revealImageFrame(el.querySelectorAll('.experience-frame'), {
      trigger: el,
    });
    const listCtx = revealOnScroll(el.querySelectorAll('.experience-item'), {
      trigger: el,
      stagger: 0.09,
    });
    const lineCtx = animateProgressLine(calcRailRef.current, el);

    return () => {
      textCtx?.revert();
      frameCtx?.revert();
      listCtx?.revert();
      lineCtx?.revert();
    };
  }, []);

  return (
    <div ref={containerRef}>
      {/* 2. SMART ASSESSMENT */}
      <Section className="relative overflow-hidden border-t border-[var(--color-border)] bg-[var(--color-bg-primary)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-0 font-display text-[clamp(4.5rem,15vw,13rem)] font-extrabold leading-none tracking-[-0.06em] text-white/[0.024] select-none"
        >
          ASSESSMENT
        </div>

        <PageContainer className="relative z-10 space-y-12">
          <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="type-caption font-semibold tracking-[0.22em] text-[var(--color-lime)] uppercase">
                02 / SMART ASSESSMENT
              </p>
              <h2 className="type-display mt-4 text-[var(--color-text-primary)]">
                <span className="text-mask">
                  <span className="experience-mask text-mask-inner">EVERY RUPEE</span>
                </span>
                <span className="text-mask">
                  <span className="experience-mask text-mask-inner text-[var(--color-emerald-primary)]">
                    EXPLAINED.
                  </span>
                </span>
              </h2>
            </div>
            <div className="experience-item lg:col-span-5">
              <p className="type-body-lg text-[var(--color-text-secondary)]">
                Tax calculations flow down a deterministic server-side rule rail—linking ward
                rates, built-up dimensions, and early-filing rebates with zero ambiguity.
              </p>
            </div>
          </div>

          {/* Animated Calculation Rail Storytelling */}
          <div className="relative pt-4">
            <div
              aria-hidden="true"
              className="absolute top-12 right-12 left-12 hidden h-px bg-[var(--color-border)] lg:block"
            >
              <div
                ref={calcRailRef}
                className="h-full w-full bg-gradient-to-r from-[var(--color-emerald-primary)] via-[var(--color-lime)] to-[var(--color-emerald-primary)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {ASSESSMENT_PIPELINE.map((stage, idx) => (
                <motion.div
                  key={stage.step}
                  initial={reducedMotion ? false : { opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.45, delay: reducedMotion ? 0 : idx * 0.08 }}
                  className={`relative rounded-[var(--radius-xl)] border p-6 ${
                    idx === 3
                      ? 'border-[var(--color-lime)]/45 bg-gradient-to-br from-[#142019] to-[#0a100d] shadow-[var(--shadow-elevated)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)]/85'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-full border font-mono text-xs font-bold ${
                        idx === 3
                          ? 'border-[var(--color-lime)] bg-[var(--color-lime)] text-[#071008]'
                          : 'border-[var(--color-emerald-border)] bg-[var(--color-bg-secondary)] text-[var(--color-emerald-primary)]'
                      }`}
                    >
                      {stage.step}
                    </span>
                    <Calculator
                      className={`h-4 w-4 ${
                        idx === 3 ? 'text-[var(--color-lime)]' : 'text-[var(--color-text-muted)]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-6 text-xs tracking-[0.14em] text-[var(--color-text-muted)] uppercase">
                    {stage.label}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-[var(--color-text-primary)]">
                    {stage.amount}
                  </p>
                  <p className="mt-3 border-t border-[var(--color-border)] pt-3 font-mono text-xs text-[var(--color-text-secondary)]">
                    {stage.formula}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </PageContainer>
      </Section>

      {/* 3. DIGITAL PAYMENTS */}
      <Section
        surface="secondary"
        className="relative overflow-hidden border-t border-[var(--color-border)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-6 right-0 font-display text-[clamp(4.5rem,15vw,13rem)] font-extrabold leading-none tracking-[-0.06em] text-white/[0.025] select-none"
        >
          PAYMENTS
        </div>

        <PageContainer className="relative z-10">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <p className="type-caption font-semibold tracking-[0.22em] text-[var(--color-emerald-primary)] uppercase">
                03 / DIGITAL PAYMENTS
              </p>
              <h2 className="type-display text-[var(--color-text-primary)]">
                <span className="text-mask">
                  <span className="experience-mask text-mask-inner">INSTANT</span>
                </span>
                <span className="text-mask">
                  <span className="experience-mask text-mask-inner text-[var(--color-lime)]">
                    SETTLEMENT.
                  </span>
                </span>
              </h2>
              <p className="experience-item type-body-lg text-[var(--color-text-secondary)]">
                Backend-computed INR orders, cryptographic HMAC-SHA256 verification, and idempotent
                webhook reconciliation ensure every municipal payment settles cleanly.
              </p>
              <div className="experience-item flex flex-wrap gap-3 pt-1">
                <PrimaryButton
                  size="sm"
                  rightIcon={<ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => navigate('/payments')}
                >
                  Pay Property Tax
                </PrimaryButton>
              </div>
            </div>

            {/* Animated Transaction Visual Stage */}
            <div className="lg:col-span-7">
              <div className="experience-frame relative overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-emerald-border)] bg-gradient-to-br from-[#0e1713] via-[#090f0c] to-[#050706] p-7 shadow-[var(--shadow-elevated)] sm:p-10">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[var(--color-lime)]/10 blur-[80px]"
                />

                <div className="relative z-10 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-border)] pb-5">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--color-lime)]/40 bg-[var(--color-lime-soft)] text-[var(--color-lime)]">
                        <CreditCard className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs tracking-[0.16em] text-[var(--color-text-muted)] uppercase">
                          RAZORPAY GATEWAY STREAM
                        </p>
                        <p className="font-mono text-sm font-semibold text-[var(--color-text-primary)]">
                          order_NIV_2026_88412A
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] px-3 py-1 text-xs font-semibold text-[var(--color-emerald-primary)]">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      HMAC-SHA256
                    </span>
                  </div>

                  {/* Animated 3-node Transaction Flow */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {[
                      {
                        label: 'Order Locked',
                        value: '₹9,034.50',
                        sub: '903,450 paise · Server',
                        active: false,
                      },
                      {
                        label: 'Signature Verified',
                        value: '256-BIT',
                        sub: 'Timing-safe digest',
                        active: false,
                      },
                      {
                        label: 'Ledger Settled',
                        value: 'PAID',
                        sub: 'Balance updated live',
                        active: true,
                      },
                    ].map((node, index) => (
                      <motion.div
                        key={node.label}
                        initial={reducedMotion ? false : { opacity: 0, scale: 0.96 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true, amount: 0.3 }}
                        transition={{ duration: 0.4, delay: reducedMotion ? 0 : index * 0.12 }}
                        className={`rounded-[var(--radius-lg)] border p-4 ${
                          node.active
                            ? 'border-[var(--color-lime)]/55 bg-[var(--color-lime-soft)]'
                            : 'border-[var(--color-border)] bg-[#0b100e]/85'
                        }`}
                      >
                        <span className="text-[11px] tracking-[0.14em] text-[var(--color-text-muted)] uppercase">
                          {node.label}
                        </span>
                        <p
                          className={`mt-2 font-mono text-lg font-bold ${
                            node.active
                              ? 'text-[var(--color-lime)]'
                              : 'text-[var(--color-text-primary)]'
                          }`}
                        >
                          {node.value}
                        </p>
                        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{node.sub}</p>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </PageContainer>
      </Section>

      {/* 4. YOUR RECORDS */}
      <Section className="relative overflow-hidden border-t border-[var(--color-border)] bg-[var(--color-bg-primary)]">
        <PageContainer className="relative z-10">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Overlapping Digital Receipt Stack */}
            <div className="order-2 lg:order-1 lg:col-span-7">
              <div className="relative space-y-4 lg:space-y-0 lg:py-8">
                {RECEIPT_STACK.map((receipt, index) => (
                  <motion.div
                    key={receipt.id}
                    whileHover={reducedMotion ? undefined : { y: -4, scale: 1.01 }}
                    transition={{ duration: 0.25 }}
                    className={`rounded-[var(--radius-xl)] border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6 transition-shadow ${
                      index < 2 ? 'lg:mb-4' : ''
                    } ${receipt.offsetClass}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-emerald-border)] bg-[var(--color-emerald-muted)] text-[var(--color-emerald-primary)]">
                          <Receipt className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="font-mono text-sm font-bold text-[var(--color-text-primary)]">
                            {receipt.id}
                          </p>
                          <p className="text-xs text-[var(--color-text-muted)]">
                            {receipt.year} · {receipt.method}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-5">
                        <div className="text-right">
                          <p className="font-mono text-base font-bold text-[var(--color-lime)]">
                            {receipt.amount}
                          </p>
                          <p className="text-[11px] text-[var(--color-text-muted)]">{receipt.date}</p>
                        </div>
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border-strong)] text-[var(--color-text-secondary)]">
                          <Download className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="order-1 space-y-6 lg:order-2 lg:col-span-5">
              <p className="type-caption font-semibold tracking-[0.22em] text-[var(--color-lime)] uppercase">
                04 / YOUR RECORDS
              </p>
              <h2 className="type-display text-[var(--color-text-primary)]">
                <span className="text-mask">
                  <span className="experience-mask text-mask-inner">ARCHIVE</span>
                </span>
                <span className="text-mask">
                  <span className="experience-mask text-mask-inner text-[var(--color-metal-light)]">
                    BUILT FOR YEARS.
                  </span>
                </span>
              </h2>
              <p className="experience-item type-body-lg text-[var(--color-text-secondary)]">
                Every verified settlement generates a permanent digital receipt PDF and immutable
                payment history timeline—ready for audits, loans, and ownership transfers anytime.
              </p>
              <div className="experience-item flex flex-wrap items-center gap-4 pt-1">
                <OutlineButton
                  size="sm"
                  leftIcon={<FileCheck2 className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => navigate('/receipts')}
                >
                  Open Receipt Vault
                </OutlineButton>
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-emerald-primary)]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Official PDF Export
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                  <CheckCircle2 className="h-4 w-4 text-[var(--color-lime)]" aria-hidden="true" />
                  Full History Trail
                </span>
              </div>
            </div>
          </div>
        </PageContainer>
      </Section>
    </div>
  );
}
