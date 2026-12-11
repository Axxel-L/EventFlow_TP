<?php

namespace App\EventListener;

use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Serializer\Exception\NotEncodableValueException;

final class InvalidCheckInJsonSubscriber implements EventSubscriberInterface
{
    /** @return array<string, array{string, int}> */
    public static function getSubscribedEvents(): array
    {
        return [KernelEvents::EXCEPTION => ['onKernelException', 16]];
    }

    public function onKernelException(ExceptionEvent $event): void
    {
        $exception = $event->getThrowable();

        if ('ticket_check_in' !== $event->getRequest()->attributes->get('_route')
            || !$exception instanceof BadRequestHttpException
            || !$exception->getPrevious() instanceof NotEncodableValueException) {
            return;
        }

        $event->setResponse(new JsonResponse([
            'status' => 'invalid',
            'detail' => 'Corps JSON invalide.',
        ], JsonResponse::HTTP_UNPROCESSABLE_ENTITY));
    }
}
