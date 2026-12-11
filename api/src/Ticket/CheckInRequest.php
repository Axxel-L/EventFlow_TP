<?php

namespace App\Ticket;

use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Validator\Constraints as Assert;

final class CheckInRequest
{
    #[Assert\NotBlank]
    #[Assert\Uuid]
    public string $scanId = '';

    #[Assert\Regex(pattern: '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/')]
    public ?string $scannedAt = null;

    public function scannedAtDate(): ?\DateTimeImmutable
    {
        if (null === $this->scannedAt) {
            return null;
        }

        try {
            return new \DateTimeImmutable($this->scannedAt);
        } catch (\Exception) {
            throw new UnprocessableEntityHttpException('scannedAt invalide.');
        }
    }
}
