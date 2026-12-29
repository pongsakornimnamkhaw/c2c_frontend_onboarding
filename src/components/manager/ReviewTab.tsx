"use client";
// แท็บประเมินของหัวหน้า: รอบวันที่ 45 → 90 → รอบตัดสินผล (TEAM_PLAN งาน G4)
// รอบ 45/90 ใช้ ReviewForm · รอบตัดสินผลใช้ ProbationForm เดิม (POST /api/plans/{id}/probation)
import { useState } from "react";
import p from "@/components/portal/portal.module.css";
import ReviewForm, {
  checkpointLabel,
  ReviewView,
} from "@/components/portal/ReviewForm";
import {
  type Checkpoint,
  checkpoints,
  type Employee,
  type Evaluation,
} from "@/mocks/onboarding";
import {
  type Actor,
  checkpointDue,
  submitProgressReview,
  useOnboarding,
  visibleReviews,
} from "@/services/onboarding";
import GrowthSummary from "./GrowthSummary";
import ProbationForm from "./ProbationForm";

export default function ReviewTab({
  person,
  actor,
  evaluation,
}: {
  person: Employee;
  actor: Actor;
  evaluation?: Evaluation;
}) {
  const { reviews, evaluations } = useOnboarding();
  const seen = visibleReviews(reviews, evaluations, person.id, "manager");
  const managerReview = (c: Checkpoint) =>
    seen.find((r) => r.checkpoint === c && r.reviewer === "manager");
  const done = (c: Checkpoint) =>
    (c === "final" && !!evaluation) || !!managerReview(c);
  // เริ่มที่รอบแรกที่ยังไม่ได้ประเมิน
  const [round, setRound] = useState<Checkpoint>(
    () => checkpoints.find((c) => !done(c.id))?.id ?? "final",
  );
  const due = checkpointDue(person, round, evaluations);
  const self = seen.find(
    (r) => r.checkpoint === round && r.reviewer === "self",
  );

  return (
    <>
      <GrowthSummary employeeId={person.id} viewer="manager" />
      <fieldset className={p.chips} aria-label="รอบประเมิน">
        {checkpoints.map((c) => (
          <button
            type="button"
            key={c.id}
            aria-pressed={round === c.id}
            onClick={() => setRound(c.id)}
          >
            {c.label} <span>{done(c.id) ? "ส่งแล้ว" : "ยังไม่ส่ง"}</span>
          </button>
        ))}
      </fieldset>
      {round === "final" ? (
        <ProbationForm person={person} actor={actor} evaluation={evaluation} />
      ) : (
        <ReviewForm
          key={`${person.id}-${round}`}
          mode="manager"
          checkpoint={round}
          due={due}
          review={managerReview(round)}
          onSubmit={(input) =>
            submitProgressReview(person.id, round, input, actor)
          }
        />
      )}
      {self && (
        <div className={p.group}>
          <h3>ผลประเมินตัวเองของพนักงาน · {checkpointLabel(round)}</h3>
          <ReviewView review={self} />
        </div>
      )}
    </>
  );
}
