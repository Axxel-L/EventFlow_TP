<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261211113000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Rôles explicites : participant, admin et scanner sans ROLE_USER implicite';
    }

    public function up(Schema $schema): void
    {
        $this->normalizeRoles(static function (array $roles): array {
            if (in_array('ROLE_SCANNER', $roles, true)) {
                return array_values(array_diff($roles, ['ROLE_USER']));
            }

            if ([] === $roles) {
                return ['ROLE_USER'];
            }

            if (in_array('ROLE_ADMIN', $roles, true) && !in_array('ROLE_USER', $roles, true)) {
                $roles[] = 'ROLE_USER';
            }

            return array_values(array_unique($roles));
        });
    }

    public function down(Schema $schema): void
    {
        $this->normalizeRoles(static function (array $roles): array {
            if (['ROLE_USER'] === $roles) {
                return [];
            }

            if (in_array('ROLE_ADMIN', $roles, true) && in_array('ROLE_USER', $roles, true)) {
                return array_values(array_diff($roles, ['ROLE_USER']));
            }

            return $roles;
        });
    }

    /** @param callable(list<string>): list<string> $normalize */
    private function normalizeRoles(callable $normalize): void
    {
        foreach ($this->connection->fetchAllAssociative('SELECT id, roles FROM "user"') as $row) {
            $current = json_decode((string) $row['roles'], true);

            if (!is_array($current)) {
                continue;
            }

            $current = array_values(array_map('strval', $current));
            $normalized = $normalize($current);

            if ($normalized !== $current) {
                $this->connection->executeStatement(
                    'UPDATE "user" SET roles = ? WHERE id = ?',
                    [json_encode($normalized, \JSON_THROW_ON_ERROR), $row['id']],
                );
            }
        }
    }
}
