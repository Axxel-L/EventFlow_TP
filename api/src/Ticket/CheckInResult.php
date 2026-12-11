<?php

namespace App\Ticket;

final readonly class CheckInResult
{
    public function __construct(
        public CheckInOutcome $outcome,
        public string $ticketUuid = '',
        public ?int $eventId = null,
        public ?string $eventTitle = null,
        public ?\DateTimeImmutable $eventStartsAt = null,
        public ?\DateTimeImmutable $checkedInAt = null,
        public ?\DateTimeImmutable $recordedAt = null,
        public ?\DateTimeImmutable $firstCheckedInAt = null,
        public bool $idempotent = false,
    ) {
    }
}
