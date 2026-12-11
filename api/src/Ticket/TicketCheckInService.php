<?php

namespace App\Ticket;

use App\Entity\Registration;
use App\Entity\Ticket;
use App\Entity\User;
use App\Repository\TicketRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Uid\Uuid;

final class TicketCheckInService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly TicketRepository $tickets,
    ) {
    }

    public function checkIn(
        string $uuid,
        string $scanId,
        ?\DateTimeImmutable $scannedAt,
        User $scanner,
    ): CheckInResult {
        $ticketUuid = $this->normalizeUuid($uuid);

        if (null === $ticketUuid) {
            return new CheckInResult(CheckInOutcome::Unknown);
        }

        $normalizedScanId = $this->normalizeUuid($scanId);

        if (null === $normalizedScanId) {
            throw new UnprocessableEntityHttpException('scanId invalide.');
        }

        $now = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
        $recordedAt = $now->setTimestamp($now->getTimestamp());
        $scannedAt = null === $scannedAt ? $recordedAt : $this->toUtc($scannedAt);
        $scannedAt = $scannedAt->setTimestamp($scannedAt->getTimestamp());

        if ($scannedAt > $recordedAt->modify('+5 minutes')) {
            throw new UnprocessableEntityHttpException('scannedAt ne peut pas être dans le futur.');
        }

        $scannerId = $scanner->getId();

        if (null === $scannerId) {
            throw new UnprocessableEntityHttpException('Scanner invalide.');
        }

        $affected = $this->em->getConnection()->executeStatement(
            'UPDATE ticket
                SET checked_in_at = :scannedAt,
                    check_in_recorded_at = :recordedAt,
                    checked_in_by_id = :scannerId,
                    check_in_scan_id = :scanId
              WHERE uuid = :uuid
                AND checked_in_at IS NULL
                AND EXISTS (
                    SELECT 1 FROM registration
                     WHERE registration.id = ticket.registration_id
                       AND registration.status = :confirmed
                )',
            [
                'scannedAt' => $scannedAt,
                'recordedAt' => $recordedAt,
                'scannerId' => $scannerId,
                'scanId' => $normalizedScanId,
                'uuid' => $ticketUuid,
                'confirmed' => Registration::STATUS_CONFIRMED,
            ],
            [
                'scannedAt' => Types::DATETIME_IMMUTABLE,
                'recordedAt' => Types::DATETIME_IMMUTABLE,
                'scannerId' => Types::INTEGER,
                'scanId' => Types::STRING,
                'uuid' => Types::STRING,
                'confirmed' => Types::STRING,
            ],
        );

        $ticket = $this->tickets->findOneByUuidWithEvent($ticketUuid);

        if (null === $ticket || Registration::STATUS_CONFIRMED !== $ticket->getRegistration()->getStatus()) {
            return new CheckInResult(CheckInOutcome::Unknown);
        }

        if (1 === $affected) {
            return $this->result($ticket, CheckInOutcome::Valid, $scannedAt, $recordedAt);
        }

        $checkedInAt = $ticket->getCheckedInAt();

        if ($ticket->getCheckInScanId() === $normalizedScanId) {
            return $this->result($ticket, CheckInOutcome::Valid, $checkedInAt, $ticket->getCheckInRecordedAt(), true);
        }

        return $this->result($ticket, CheckInOutcome::AlreadyUsed, null, null, firstCheckedInAt: $checkedInAt);
    }

    private function result(
        Ticket $ticket,
        CheckInOutcome $outcome,
        ?\DateTimeImmutable $checkedInAt = null,
        ?\DateTimeImmutable $recordedAt = null,
        bool $idempotent = false,
        ?\DateTimeImmutable $firstCheckedInAt = null,
    ): CheckInResult {
        $event = $ticket->getRegistration()->getEvent();
        $eventStartsAt = $event?->getStartsAt();

        return new CheckInResult(
            $outcome,
            $ticket->getUuid(),
            $event?->getId(),
            $event?->getTitle(),
            null === $eventStartsAt ? null : $this->toUtc($eventStartsAt),
            null === $checkedInAt ? null : $this->toUtc($checkedInAt),
            null === $recordedAt ? null : $this->toUtc($recordedAt),
            null === $firstCheckedInAt ? null : $this->toUtc($firstCheckedInAt),
            $idempotent,
        );
    }

    private function normalizeUuid(string $value): ?string
    {
        try {
            return Uuid::fromString($value)->toRfc4122();
        } catch (\InvalidArgumentException) {
            return null;
        }
    }

    private function toUtc(\DateTimeImmutable $date): \DateTimeImmutable
    {
        return $date->setTimezone(new \DateTimeZone('UTC'));
    }
}
