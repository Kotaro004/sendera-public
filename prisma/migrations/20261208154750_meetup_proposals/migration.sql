-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('ABIERTA', 'ACEPTADA', 'RECHAZADA', 'CANCELADA');

-- CreateTable
CREATE TABLE "meetup_proposals" (
    "id" TEXT NOT NULL,
    "meetupId" TEXT NOT NULL,
    "proposedById" TEXT NOT NULL,
    "proposedDateTime" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "status" "ProposalStatus" NOT NULL DEFAULT 'ABIERTA',
    "eligibleUserIds" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "meetup_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposal_votes" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "vote" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "proposal_votes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "meetup_proposals_meetupId_idx" ON "meetup_proposals"("meetupId");

-- CreateIndex
CREATE INDEX "meetup_proposals_meetupId_status_idx" ON "meetup_proposals"("meetupId", "status");

-- CreateIndex
CREATE INDEX "proposal_votes_proposalId_idx" ON "proposal_votes"("proposalId");

-- CreateIndex
CREATE UNIQUE INDEX "proposal_votes_proposalId_userId_key" ON "proposal_votes"("proposalId", "userId");

-- AddForeignKey
ALTER TABLE "meetup_proposals" ADD CONSTRAINT "meetup_proposals_meetupId_fkey" FOREIGN KEY ("meetupId") REFERENCES "meetups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meetup_proposals" ADD CONSTRAINT "meetup_proposals_proposedById_fkey" FOREIGN KEY ("proposedById") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_votes" ADD CONSTRAINT "proposal_votes_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "meetup_proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_votes" ADD CONSTRAINT "proposal_votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
