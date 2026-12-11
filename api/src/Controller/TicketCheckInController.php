<?php

namespace App\Controller;

use App\Entity\User;
use App\Ticket\CheckInOutcome;
use App\Ticket\CheckInRequest;
use App\Ticket\CheckInResult;
use App\Ticket\TicketCheckInService;
use Symfony\Component\ExpressionLanguage\Expression;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

final class TicketCheckInController
{
    public function __construct(
        private readonly TicketCheckInService $checkIns,
    ) {
    }

    #[Route(
        '/api/tickets/{uuid}/check-in',
        name: 'ticket_check_in',
        methods: ['POST'],
        requirements: ['uuid' => '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'],
    )]
    #[IsGranted(new Expression("is_granted('ROLE_SCANNER') or is_granted('ROLE_ADMIN')"))]
    public function __invoke(
        string $uuid,
        #[MapRequestPayload] CheckInRequest $payload,
        #[CurrentUser] User $scanner,
    ): JsonResponse {
        $result = $this->checkIns->checkIn($uuid, $payload->scanId, $payload->scannedAtDate(), $scanner);

        return match ($result->outcome) {
            CheckInOutcome::Valid => new JsonResponse([
                'status' => 'valid',
                'ticket' => $result->ticketUuid,
                'event' => $this->event($result),
                'checkedInAt' => $this->date($result->checkedInAt),
                'recordedAt' => $this->date($result->recordedAt),
                'idempotent' => $result->idempotent,
            ]),
            CheckInOutcome::AlreadyUsed => new JsonResponse([
                'status' => 'already_used',
                'ticket' => $result->ticketUuid,
                'event' => $this->event($result),
                'firstCheckedInAt' => $this->date($result->firstCheckedInAt),
            ], JsonResponse::HTTP_CONFLICT),
            CheckInOutcome::Unknown => new JsonResponse(['status' => 'unknown'], JsonResponse::HTTP_NOT_FOUND),
        };
    }

    /** @return array{id: ?int, title: ?string, startsAt: ?string} */
    private function event(CheckInResult $result): array
    {
        return [
            'id' => $result->eventId,
            'title' => $result->eventTitle,
            'startsAt' => $this->date($result->eventStartsAt),
        ];
    }

    private function date(?\DateTimeImmutable $date): ?string
    {
        return $date?->format(\DateTimeInterface::ATOM);
    }
}
