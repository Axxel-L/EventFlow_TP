<?php

namespace App\Payment;

use App\Entity\Registration;
use Stripe\Exception\ExceptionInterface;
use Stripe\StripeClient;

final class StripePaymentGateway implements PaymentGateway
{
    private const CHECKOUT_TTL_SECONDS = 1900;

    public function __construct(
        private readonly string $secretKey,
        private readonly string $frontUrl,
    ) {
    }

    public function createCheckoutSession(Registration $registration): CheckoutSession
    {
        if ('' === trim($this->secretKey)) {
            throw new \RuntimeException('La clé Stripe n’est pas configurée.');
        }

        $event = $registration->getEvent();

        try {
            $session = (new StripeClient($this->secretKey))->checkout->sessions->create([
                'mode' => 'payment',
                'line_items' => [[
                    'quantity' => 1,
                    'price_data' => [
                        'currency' => 'eur',
                        'unit_amount' => $event->getPriceCents(),
                        'product_data' => ['name' => $event->getTitle()],
                    ],
                ]],
                'success_url' => $this->frontUrl().'/events?payment=success&session_id={CHECKOUT_SESSION_ID}',
                'cancel_url' => $this->frontUrl().'/events?payment=cancelled',
                'client_reference_id' => (string) $registration->getId(),
                'metadata' => [
                    'registration_id' => (string) $registration->getId(),
                    'event_id' => (string) $event->getId(),
                ],
                'expires_at' => time() + self::CHECKOUT_TTL_SECONDS,
            ]);
        } catch (ExceptionInterface $exception) {
            throw new \RuntimeException('Stripe est momentanément indisponible.', 0, $exception);
        }

        return new CheckoutSession(
            $session->id,
            (string) $session->url,
            new \DateTimeImmutable('@'.$session->expires_at),
        );
    }

    private function frontUrl(): string
    {
        return rtrim($this->frontUrl, '/');
    }
}
