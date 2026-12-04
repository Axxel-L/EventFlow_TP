<?php

namespace App\Controller;

use App\Payment\StripeWebhookHandler;
use App\Payment\StripeWebhookVerifier;
use Stripe\Exception\SignatureVerificationException;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

final class StripeWebhookController
{
    public function __construct(
        private readonly StripeWebhookVerifier $verifier,
        private readonly StripeWebhookHandler $handler,
    ) {
    }

    #[Route('/api/webhooks/stripe', name: 'stripe_webhook', methods: ['POST'])]
    public function __invoke(Request $request): JsonResponse
    {
        try {
            $event = $this->verifier->verify(
                $request->getContent(),
                $request->headers->get('Stripe-Signature'),
            );
        } catch (SignatureVerificationException|\UnexpectedValueException) {
            return new JsonResponse(['detail' => 'Signature Stripe invalide.'], Response::HTTP_BAD_REQUEST);
        }

        $this->handler->handle($event);

        return new JsonResponse(['status' => 'ok']);
    }
}
