<?php

namespace App\Payment;

use Stripe\Event;
use Stripe\Webhook;

final class StripeWebhookVerifier
{
    public function __construct(
        private readonly string $webhookSecret,
    ) {
    }

    /**
     * @throws \UnexpectedValueException                        quand la signature ou le secret sont absents
     * @throws \Stripe\Exception\SignatureVerificationException quand la signature est invalide
     */
    public function verify(string $payload, ?string $signature): Event
    {
        if (null === $signature || '' === $signature) {
            throw new \UnexpectedValueException('Signature Stripe absente.');
        }

        if ('' === trim($this->webhookSecret)) {
            throw new \UnexpectedValueException('Secret de signature Stripe non configuré.');
        }

        return Webhook::constructEvent($payload, $signature, $this->webhookSecret);
    }
}
