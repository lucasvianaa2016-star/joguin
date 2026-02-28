#include <algorithm>
#include <iomanip>
#include <iostream>
#include <random>
#include <string>
#include <vector>

struct Ship {
    int hull{100};
    int shields{70};
    int energy{100};
    int weaponLevel{1};
    int engineLevel{1};
    int defenseLevel{1};
};

struct EnemyWave {
    int raiders;
    int bombers;
    int elite;
};

class Game {
public:
    Game() : rng_(std::random_device{}()) {}

    void run() {
        intro();
        while (ship_.hull > 0 && stage_ <= maxStage_) {
            std::cout << "\n========== SETOR " << stage_ << " ==========" << std::endl;
            EnemyWave wave = generateWave();
            stageLoop(wave);
            if (ship_.hull <= 0) {
                break;
            }
            if (stage_ <= maxStage_) {
                upgradeMenu();
            }
        }

        if (ship_.hull > 0) {
            std::cout << "\nVocê venceu a campanha! Pontuação final: " << score_ << "\n";
        } else {
            std::cout << "\nSua nave foi destruída. Pontuação final: " << score_ << "\n";
        }
    }

private:
    Ship ship_;
    int stage_{1};
    int maxStage_{6};
    int score_{0};
    std::mt19937 rng_;

    int rnd(int min, int max) {
        std::uniform_int_distribution<int> dist(min, max);
        return dist(rng_);
    }

    void intro() {
        std::cout << "=== ASTEROID COMMANDER - ESTRATÉGIA C++ ===\n";
        std::cout << "Gerencie energia, escudos e armas em uma campanha de 6 setores.\n";
        std::cout << "Acoes por turno:\n";
        std::cout << "  1) Ataque focado\n";
        std::cout << "  2) Sobrecarga de escudos\n";
        std::cout << "  3) Manobra evasiva\n";
        std::cout << "  4) Recarga de energia\n";
    }

    EnemyWave generateWave() {
        EnemyWave wave;
        wave.raiders = rnd(2 + stage_, 4 + stage_ * 2);
        wave.bombers = rnd(stage_ / 2, stage_ + 1);
        wave.elite = std::max(0, stage_ - 2) + (rnd(0, 100) < 35 ? 1 : 0);
        return wave;
    }

    void printShipStatus() const {
        std::cout << "\nNave => Casco: " << ship_.hull
                  << " | Escudos: " << ship_.shields
                  << " | Energia: " << ship_.energy
                  << " | Armas: " << ship_.weaponLevel
                  << " | Motor: " << ship_.engineLevel
                  << " | Defesa: " << ship_.defenseLevel << "\n";
    }

    int totalEnemies(const EnemyWave& wave) const {
        return wave.raiders + wave.bombers + wave.elite;
    }

    void applyEnemyTurn(const EnemyWave& wave, bool evasive) {
        int rawDamage = wave.raiders * rnd(2, 4) + wave.bombers * rnd(4, 7) + wave.elite * rnd(7, 11);

        if (evasive) {
            int avoid = 20 + ship_.engineLevel * 7;
            rawDamage = std::max(0, rawDamage - avoid);
        }

        int mitigation = 5 + ship_.defenseLevel * 3;
        rawDamage = std::max(0, rawDamage - mitigation);

        int shieldAbsorb = std::min(ship_.shields, rawDamage);
        ship_.shields -= shieldAbsorb;
        int hullDamage = rawDamage - shieldAbsorb;
        ship_.hull = std::max(0, ship_.hull - hullDamage);

        std::cout << "Inimigo causou " << rawDamage << " de dano total"
                  << " (" << shieldAbsorb << " no escudo, " << hullDamage << " no casco).\n";
    }

    void stageLoop(EnemyWave& wave) {
        int turn = 1;
        while (ship_.hull > 0 && totalEnemies(wave) > 0) {
            printShipStatus();
            std::cout << "Inimigos => Raiders: " << wave.raiders
                      << " | Bombers: " << wave.bombers
                      << " | Elite: " << wave.elite << "\n";

            bool evasive = false;
            int action = askAction();
            executeAction(action, wave, evasive);

            randomEvent();

            if (totalEnemies(wave) > 0) {
                applyEnemyTurn(wave, evasive);
            }

            ship_.energy = std::min(100, ship_.energy + 7 + ship_.engineLevel * 2);
            ship_.shields = std::min(100, ship_.shields + 3 + ship_.defenseLevel);

            score_ += std::max(0, 15 * stage_ + turn * 2);
            turn++;
        }

        if (ship_.hull > 0) {
            int bonus = 120 * stage_ + ship_.hull;
            score_ += bonus;
            std::cout << "\nSetor " << stage_ << " limpo! Bonus: " << bonus << "\n";
            stage_++;
        }
    }

    int askAction() {
        int action;
        while (true) {
            std::cout << "\nEscolha acao [1-4]: ";
            if (std::cin >> action && action >= 1 && action <= 4) {
                return action;
            }
            std::cin.clear();
            std::cin.ignore(10000, '\n');
            std::cout << "Entrada invalida.\n";
        }
    }

    void executeAction(int action, EnemyWave& wave, bool& evasive) {
        switch (action) {
            case 1:
                actionAttack(wave);
                break;
            case 2:
                actionShieldBoost();
                break;
            case 3:
                evasive = actionEvasiveManeuver(wave);
                break;
            case 4:
                actionEnergyRecharge();
                break;
            default:
                break;
        }
    }

    void actionAttack(EnemyWave& wave) {
        int energyCost = std::max(12, 28 - ship_.weaponLevel * 3);
        if (ship_.energy < energyCost) {
            std::cout << "Energia insuficiente para ataque focado!\n";
            return;
        }
        ship_.energy -= energyCost;

        int damage = rnd(12, 18) + ship_.weaponLevel * rnd(5, 8);
        std::cout << "Ataque focado gerou " << damage << " de dano potencial.\n";

        while (damage > 0 && totalEnemies(wave) > 0) {
            if (wave.elite > 0 && damage >= 20) {
                wave.elite--;
                damage -= 20;
                score_ += 140;
                std::cout << "  - Um inimigo ELITE foi destruido.\n";
            } else if (wave.bombers > 0 && damage >= 12) {
                wave.bombers--;
                damage -= 12;
                score_ += 90;
                std::cout << "  - Um BOMBER foi destruido.\n";
            } else if (wave.raiders > 0 && damage >= 8) {
                wave.raiders--;
                damage -= 8;
                score_ += 50;
                std::cout << "  - Um RAIDER foi destruido.\n";
            } else {
                break;
            }
        }
    }

    void actionShieldBoost() {
        int cost = 22;
        if (ship_.energy < cost) {
            std::cout << "Energia insuficiente para sobrecarga de escudos!\n";
            return;
        }
        ship_.energy -= cost;
        int restored = 18 + ship_.defenseLevel * 4;
        ship_.shields = std::min(100, ship_.shields + restored);
        std::cout << "Escudos reforcados em " << restored << " pontos.\n";
    }

    bool actionEvasiveManeuver(EnemyWave& wave) {
        int cost = std::max(14, 24 - ship_.engineLevel * 2);
        if (ship_.energy < cost) {
            std::cout << "Energia insuficiente para manobra evasiva!\n";
            return false;
        }
        ship_.energy -= cost;

        int precisionHit = rnd(0, 100);
        if (precisionHit < 35 + ship_.engineLevel * 6) {
            if (wave.raiders > 0) {
                wave.raiders--;
                score_ += 55;
                std::cout << "Manobra perfeita! Um raider colidiu e foi destruido.\n";
            }
        }

        std::cout << "Manobra evasiva ativada para reduzir dano recebido.\n";
        return true;
    }

    void actionEnergyRecharge() {
        int gain = 24 + rnd(0, 12) + ship_.engineLevel * 3;
        ship_.energy = std::min(100, ship_.energy + gain);
        std::cout << "Baterias recarregadas em " << gain << ".\n";
    }

    void randomEvent() {
        int roll = rnd(1, 100);
        if (roll <= 18) {
            int extra = rnd(6, 15);
            ship_.energy = std::min(100, ship_.energy + extra);
            std::cout << "Evento: você coletou celulas de energia (+" << extra << ").\n";
        } else if (roll <= 30) {
            int meteor = rnd(4, 10);
            std::cout << "Evento: chuva de micro-meteoros!" << std::endl;
            int shieldHit = std::min(ship_.shields, meteor);
            ship_.shields -= shieldHit;
            int hullHit = meteor - shieldHit;
            ship_.hull = std::max(0, ship_.hull - hullHit);
        }
    }

    void upgradeMenu() {
        std::cout << "\n=== Hangar de Upgrade ===\n";
        std::cout << "1) Armas +1\n2) Defesa +1\n3) Motor +1\nEscolha upgrade [1-3]: ";

        int choice;
        if (!(std::cin >> choice)) {
            std::cin.clear();
            std::cin.ignore(10000, '\n');
            choice = 1;
        }

        switch (choice) {
            case 1:
                ship_.weaponLevel++;
                std::cout << "Armas aprimoradas para nivel " << ship_.weaponLevel << ".\n";
                break;
            case 2:
                ship_.defenseLevel++;
                std::cout << "Defesa aprimorada para nivel " << ship_.defenseLevel << ".\n";
                break;
            case 3:
                ship_.engineLevel++;
                std::cout << "Motor aprimorado para nivel " << ship_.engineLevel << ".\n";
                break;
            default:
                ship_.weaponLevel++;
                std::cout << "Opcao invalida, armas melhoradas por padrao.\n";
                break;
        }

        ship_.hull = std::min(100, ship_.hull + 12);
        ship_.shields = std::min(100, ship_.shields + 18);
        ship_.energy = std::min(100, ship_.energy + 25);
    }
};

int main() {
    Game game;
    game.run();
    return 0;
}
