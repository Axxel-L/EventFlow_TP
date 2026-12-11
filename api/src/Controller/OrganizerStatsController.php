<?php

namespace App\Controller;

use App\Service\OrganizerStatsService;
use Symfony\Component\ExpressionLanguage\Expression;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

final class OrganizerStatsController
{
    public function __construct(
        private readonly OrganizerStatsService $stats,
    ) {
    }

    #[Route('/api/organizer/stats', name: 'organizer_stats', methods: ['GET'])]
    #[IsGranted(new Expression("is_granted('ROLE_SCANNER') or is_granted('ROLE_ADMIN')"))]
    public function __invoke(): JsonResponse
    {
        return new JsonResponse($this->stats->getStats());
    }
}
