<?php

namespace App\Command;

use App\Entity\Event;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Données de démo. Idempotent : peut être relancé sans rien dupliquer.
 * Exécuté automatiquement au démarrage du conteneur api.
 */
#[AsCommand(name: 'app:seed', description: 'Crée les comptes et concerts de démonstration (idempotent)')]
final class SeedCommand
{
    private const CATALOG_FILE = __DIR__.'/../Data/concerts.json';

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly UserPasswordHasherInterface $hasher,
    ) {
    }

    public function __invoke(OutputInterface $output): int
    {
        $users = [
            ['user@eventflow.test', ['ROLE_USER']],
            ['admin@eventflow.test', ['ROLE_ADMIN', 'ROLE_USER']],
            ['scanner@eventflow.test', ['ROLE_SCANNER']],
        ];
        $repository = $this->em->getRepository(User::class);
        foreach ($users as [$email, $roles]) {
            $user = $repository->findOneBy(['email' => $email]);
            if (null === $user) {
                $user = (new User($email))->setRoles($roles);
                $user->setPassword($this->hasher->hashPassword($user, 'password'));
                $this->em->persist($user);
                $output->writeln("Utilisateur créé : $email / password");
                continue;
            }
            if ($user->getRoles() !== $roles) {
                $user->setRoles($roles);
                $output->writeln("Rôles corrigés : $email");
            }
        }

        $catalog = json_decode((string) file_get_contents(self::CATALOG_FILE), true, 512, \JSON_THROW_ON_ERROR);
        $artists = $catalog['artists'];
        $venues = $catalog['venues'];
        $created = 0;

        foreach ($catalog['concerts'] as $concert) {
            $artist = $artists[$concert['artist']] ?? null;
            $venue = $venues[$concert['venue']] ?? null;
            if (null === $artist || null === $venue) {
                continue;
            }

            $startsAt = (new \DateTimeImmutable(
                $concert['date'].' '.$concert['time'],
                new \DateTimeZone('Europe/Paris'),
            ))->setTimezone(new \DateTimeZone('UTC'));

            if ($this->em->getRepository(Event::class)->findOneBy([
                'artistSlug' => $concert['artist'],
                'startsAt' => $startsAt,
                'city' => $concert['city'],
            ])) {
                continue;
            }

            $event = (new Event())
                ->setTitle($artist['name'])
                ->setDescription(sprintf('%s en concert au %s, %s.', $artist['name'], $venue['name'], $concert['city']))
                ->setLocation($venue['name'])
                ->setCapacity($concert['capacity'])
                ->setRemainingPlaces($concert['capacity'] - $concert['sold'])
                ->setPriceCents($concert['price'] * 100)
                ->setStartsAt($startsAt)
                ->setArtistSlug($concert['artist'])
                ->setArtistRealName($artist['real'])
                ->setArtistOrigin($artist['origin'])
                ->setArtistGenre($artist['genre'])
                ->setArtistSince($artist['since'])
                ->setArtistBio($artist['bio'])
                ->setArtistHits($artist['hits'])
                ->setArtistPhoto($artist['photo'])
                ->setArtistPhotoPosition($artist['position'])
                ->setArtistPhotoCredit($artist['credit']['by'])
                ->setArtistPhotoCreditUrl($artist['credit']['url'])
                ->setArtistHue($artist['hue'])
                ->setBannerImage($artist['banner'])
                ->setBannerPosition($artist['bannerPosition'])
                ->setTour($concert['tour'])
                ->setCity($concert['city'])
                ->setVenueAddress($venue['address']);

            $this->em->persist($event);
            ++$created;
        }

        $this->em->flush();

        if ($created > 0) {
            $output->writeln($created.' concerts créés');
        }

        return Command::SUCCESS;
    }
}
