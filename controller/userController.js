const User = require("../models/user");
const {
    hacherMotDePasse,
    comparerMotDePasse,
    genererTokenJWT,
    genererCodeReinitialisation
} = require("../utils/securite");
const { ajouterTokenInvalide } = require("../middleware/auth");

function filtrerUtilisateur(utilisateur) {
    if (!utilisateur) return null;
    const objet = utilisateur.toObject ? utilisateur.toObject() : utilisateur;
    const { password, resetCode, __v, ...restant } = objet;
    return restant;
}

async function inscription(req, res) {
    try {
        const utilisateurExistant = await User.findOne({ email: req.body.email });
        if (utilisateurExistant) {
            return res.status(409).send({ message: "Email déjà utilisé" });
        }

        const utilisateur = new User({
            ...req.body,
            password: hacherMotDePasse(req.body.password),
            role: req.body.role || 'utilisateur'
        });

        await utilisateur.save();

        const token = genererTokenJWT(utilisateur);

        res.status(201).send({
            message: "Inscription réussie",
            utilisateur: filtrerUtilisateur(utilisateur),
            token
        });
    } catch (err) {
        res.status(500).send({ message: "Impossible de créer l'utilisateur", erreur: err.message });
    }
}

async function connexion(req, res) {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).send({ message: "Email et mot de passe requis" });
        }

        const utilisateur = await User.findOne({ email });
        if (!utilisateur) {
            return res.status(404).send({ message: "Utilisateur introuvable" });
        }

        const motDePasseValide = comparerMotDePasse(password, utilisateur.password);
        if (!motDePasseValide) {
            return res.status(401).send({ message: "Identifiants incorrects" });
        }

        const token = genererTokenJWT(utilisateur);

        res.status(200).send({
            message: "Connexion réussie",
            utilisateur: filtrerUtilisateur(utilisateur),
            token
        });
    } catch (err) {
        res.status(500).send({ message: "Erreur lors de la connexion", erreur: err.message });
    }
}

async function deconnexion(req, res) {
    try {
        ajouterTokenInvalide(req.tokenActif);
        res.status(200).send({ message: "Déconnexion effectuée" });
    } catch (err) {
        res.status(500).send({ message: "Erreur lors de la déconnexion" });
    }
}

async function montrerProfil(req, res) {
    res.status(200).send({
        message: "Profil chargé",
        utilisateur: filtrerUtilisateur(req.utilisateur)
    });
}

async function demanderReinitialisation(req, res) {
    try {
        const { email } = req.body;
        const utilisateur = await User.findOne({ email });

        if (!utilisateur) {
            return res.status(404).send({ message: "Aucun compte associé à cet email" });
        }

        const code = genererCodeReinitialisation();
        utilisateur.resetCode = code;
        await utilisateur.save();

        res.status(200).send({
            message: "Code de réinitialisation généré (à transmettre manuellement pour ce projet)",
            code
        });
    } catch (err) {
        res.status(500).send({ message: "Erreur lors de la génération du code" });
    }
}

async function confirmerReinitialisation(req, res) {
    try {
        const { email, code, nouveauMotDePasse } = req.body;

        if (!email || !code || !nouveauMotDePasse) {
            return res.status(400).send({ message: "Email, code et nouveau mot de passe requis" });
        }

        const utilisateur = await User.findOne({ email, resetCode: code });
        if (!utilisateur) {
            return res.status(404).send({ message: "Code invalide ou expiré" });
        }

        utilisateur.password = hacherMotDePasse(nouveauMotDePasse);
        utilisateur.resetCode = null;
        await utilisateur.save();

        res.status(200).send({ message: "Mot de passe réinitialisé" });
    } catch (err) {
        res.status(500).send({ message: "Erreur lors de la réinitialisation" });
    }
}

async function show(req, res) {
    try {
        const utilisateurs = await User.find();
        res.send(utilisateurs.map(filtrerUtilisateur));
    } catch (err) {
        res.status(500).send({ message: "Erreur lors de la récupération des utilisateurs" });
    }
}

async function showbyid(req, res) {
    try {
        const utilisateur = await User.findById(req.params.id);
        if (!utilisateur) {
            return res.status(404).send({ message: "Utilisateur introuvable" });
        }
        res.send(filtrerUtilisateur(utilisateur));
    } catch (err) {
        res.status(500).send({ message: "Erreur lors de la recherche" });
    }
}

async function showbyusername(req, res) {
    try {
        const utilisateurs = await User.find({ username: req.params.username });
        res.send(utilisateurs.map(filtrerUtilisateur));
    } catch (err) {
        res.status(500).send({ message: "Erreur lors de la recherche" });
    }
}

async function update(req, res) {
    try {
        const donnees = { ...req.body };
        if (donnees.password) {
            donnees.password = hacherMotDePasse(donnees.password);
        }

        const utilisateur = await User.findByIdAndUpdate(
            req.params.id,
            donnees,
            { new: true, runValidators: true }
        );

        if (!utilisateur) {
            return res.status(404).send({ message: "Utilisateur introuvable" });
        }

        res.status(200).send(filtrerUtilisateur(utilisateur));
    } catch (err) {
        res.status(500).send({ message: "Erreur lors de la mise à jour", erreur: err.message });
    }
}

async function deleteuser(req, res) {
    try {
        const utilisateur = await User.findByIdAndDelete(req.params.id);

        if (!utilisateur) {
            return res.status(404).send({ message: "Utilisateur introuvable" });
        }

        res.status(200).send({ message: "Utilisateur supprimé" });
    } catch (err) {
        res.status(500).send({ message: "Erreur lors de la suppression" });
    }
}

async function tableauAdmin(req, res) {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limite = Math.max(Math.min(parseInt(req.query.taille, 10) || 10, 50), 1);
        const saut = (page - 1) * limite;

        const [totalUtilisateurs, totalAdmins, utilisateurs] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ role: 'admin' }),
            User.find().sort({ createdAt: -1 }).skip(saut).limit(limite)
        ]);

        res.status(200).send({
            message: "Tableau de bord administrateur",
            statistiques: {
                totalUtilisateurs,
                totalAdmins
            },
            pagination: {
                page,
                taille: limite,
                totalPages: Math.max(Math.ceil(totalUtilisateurs / limite), 1),
                totalElements: totalUtilisateurs
            },
            utilisateurs: utilisateurs.map(filtrerUtilisateur)
        });
    } catch (err) {
        res.status(500).send({ message: "Erreur lors du chargement du tableau de bord" });
    }
}

async function adminModifierMotDePasse(req, res) {
    try {
        const { nouveauMotDePasse } = req.body;
        if (!nouveauMotDePasse) {
            return res.status(400).send({ message: "Nouveau mot de passe requis" });
        }

        const utilisateur = await User.findById(req.params.id);
        if (!utilisateur) {
            return res.status(404).send({ message: "Utilisateur introuvable" });
        }

        utilisateur.password = hacherMotDePasse(nouveauMotDePasse);
        await utilisateur.save();

        res.status(200).send({ message: "Mot de passe utilisateur mis à jour par l'administrateur" });
    } catch (err) {
        res.status(500).send({ message: "Erreur lors du changement de mot de passe" });
    }
}

module.exports = {
    inscription,
    connexion,
    deconnexion,
    montrerProfil,
    demanderReinitialisation,
    confirmerReinitialisation,
    tableauAdmin,
    adminModifierMotDePasse,
    show,
    showbyid,
    showbyusername,
    deleteuser,
    update,
    add: inscription,
    login: connexion,
    profil: montrerProfil
};
