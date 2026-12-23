import { Check } from 'lucide-react';
import { MEMBERSHIP_PLANS, formatINR } from '../lib/catalog';
import type { MembershipPlan, MembershipPlanId } from '../lib/types';

interface PlansSectionProps {
  plans?: MembershipPlan[];
  gstRatePercent?: number;
  currentPlan: MembershipPlanId;
  savingPlan: MembershipPlanId | null;
  isSignedIn: boolean;
  onSelectPlan: (planId: MembershipPlanId) => void;
}

export function PlansSection({
  plans = MEMBERSHIP_PLANS,
  gstRatePercent = 18,
  currentPlan,
  savingPlan,
  isSignedIn,
  onSelectPlan,
}: PlansSectionProps) {
  const visiblePlans = (plans.length > 0 ? plans : MEMBERSHIP_PLANS).filter(
    (p) => p.isActive !== false,
  );

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
      <div className="max-w-2xl mb-10">
        <div className="flex items-center gap-2 mb-2">
          <span aria-hidden="true" className="h-[2px] w-6 bg-[#DC0600] shrink-0" />
          <p className="text-xs font-semibold text-[#C80600] uppercase tracking-wider">Care Plans &amp; Memberships</p>
        </div>
        <h2
          className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0C]"
          style={{ textWrap: 'balance' }}
        >
          Keep your car spotless every week without daily dry-duster swirls
        </h2>
        <p className="text-sm text-zinc-600 mt-2.5 leading-relaxed">
          Flexible wash care schedules saved directly to your account. Pause or switch tiers anytime before the next billing cycle. All prices exclude {gstRatePercent}% GST.
        </p>
      </div>

      {visiblePlans.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
          <p className="font-display text-lg font-semibold text-[#0A0A0C]">
            No active membership plans right now
          </p>
          <p className="text-sm text-zinc-600 mt-1">
            You can continue booking any single wash on a pay-per-wash basis.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {visiblePlans.map((plan) => {
            const isCurrent = currentPlan === plan.id;
            const isBusy = savingPlan === plan.id;
            const suffix = plan.billingSuffix || '/ month';

            return (
              <article
                key={plan.id}
                className={`bg-white rounded-xl p-7 flex flex-col justify-between border transition-colors ${
                  plan.recommended
                    ? 'border-[#DC0600]'
                    : 'border-zinc-200 hover:border-zinc-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="font-display text-xl font-semibold text-[#0A0A0C]">
                      {plan.name}
                    </h3>
                    {isCurrent ? (
                      <span className="text-xs font-semibold text-[#15803D]">Active Plan</span>
                    ) : plan.recommended ? (
                      <span className="text-xs font-semibold text-[#C80600]">Most Chosen</span>
                    ) : null}
                  </div>
                  {plan.audience && (
                    <p className="text-xs text-zinc-500 mb-2">{plan.audience}</p>
                  )}
                  {plan.description && (
                    <p className="text-xs text-zinc-600 leading-relaxed mb-4">
                      {plan.description}
                    </p>
                  )}

                  <div className="pb-5 mb-5 border-b border-zinc-100">
                    <p className="font-display text-3xl font-bold text-[#0A0A0C] tabular-nums">
                      {formatINR(plan.monthlyPrice)}
                      <span className="text-sm font-normal text-zinc-500"> {suffix}</span>
                    </p>
                    <p className="text-xs text-zinc-600 mt-1">{plan.washesPerMonth}</p>
                    {plan.validityPeriod && (
                      <p className="text-[11px] font-medium text-zinc-500 mt-1">
                        Validity: {plan.validityPeriod}
                      </p>
                    )}
                  </div>

                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-zinc-700 leading-snug">
                        <Check className="w-4 h-4 text-[#DC0600] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onSelectPlan(isCurrent ? 'none' : plan.id)}
                    className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                      isCurrent
                        ? 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        : plan.recommended
                          ? 'bg-[#DC0600] text-white hover:bg-[#B80500]'
                          : 'bg-[#0A0A0C] text-white hover:bg-zinc-800'
                    }`}
                  >
                    {isBusy
                      ? 'Saving...'
                      : isCurrent
                        ? 'Cancel Plan'
                        : isSignedIn
                          ? `Choose ${plan.name}`
                          : `Sign In & Choose ${plan.name}`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Claim-to-proof Indian society care note */}
      <div className="mt-10 pt-8 border-t border-zinc-200 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <p className="text-sm font-semibold text-[#0A0A0C] mb-1">Society gate compliant</p>
          <p className="text-xs text-zinc-600 leading-relaxed">
            Waterless eco plans use under 500 ml RO water with zero floor runoff for covered basement bays across gated communities.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-[#0A0A0C] mb-1">Dedicated GST billing</p>
          <p className="text-xs text-zinc-600 leading-relaxed">
            Download itemised INR receipts with {gstRatePercent}% GST breakup for personal records or company car lease reimbursements.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-[#0A0A0C] mb-1">Reschedule for rain</p>
          <p className="text-xs text-zinc-600 leading-relaxed">
            Move any upcoming doorstep wash slot free of charge if heavy monsoon showers hit your neighbourhood.
          </p>
        </div>
      </div>
    </section>
  );
}
