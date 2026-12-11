<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261211101422 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Contrôle des billets : horodatage du scan, scanner et identifiant de scan';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE ticket ADD checked_in_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL');
        $this->addSql('ALTER TABLE ticket ADD check_in_recorded_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL');
        $this->addSql('ALTER TABLE ticket ADD check_in_scan_id VARCHAR(36) DEFAULT NULL');
        $this->addSql('ALTER TABLE ticket ADD checked_in_by_id INT DEFAULT NULL');
        $this->addSql('ALTER TABLE ticket ADD CONSTRAINT FK_97A0ADA342569552 FOREIGN KEY (checked_in_by_id) REFERENCES "user" (id) ON DELETE SET NULL NOT DEFERRABLE');
        $this->addSql('CREATE INDEX IDX_97A0ADA342569552 ON ticket (checked_in_by_id)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE ticket DROP CONSTRAINT FK_97A0ADA342569552');
        $this->addSql('DROP INDEX IDX_97A0ADA342569552');
        $this->addSql('ALTER TABLE ticket DROP checked_in_at');
        $this->addSql('ALTER TABLE ticket DROP check_in_recorded_at');
        $this->addSql('ALTER TABLE ticket DROP check_in_scan_id');
        $this->addSql('ALTER TABLE ticket DROP checked_in_by_id');
    }
}
