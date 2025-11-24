const express = require('express')
const router = express.Router()
const usercontroller = require('../controller/userController')
const validateuse = require('../middleware/validateuserone')
const { verifierToken, verifierAdmin } = require('../middleware/auth')

/*router.get('/add/:username/:email/:cin',(req,res)=>{
new User({

    username:req.params.username,
    email:req.params.email,
    cin:req.params.cin

}) .save()
res.send('good added')
})
*/


router.post('/adduser', validateuse.validate, usercontroller.inscription);
router.post('/inscription', validateuse.validate, usercontroller.inscription);
router.post('/login', usercontroller.connexion);
router.post('/connexion', usercontroller.connexion);
router.post('/deconnexion', verifierToken, usercontroller.deconnexion);
router.post('/mot-de-passe-oublie', usercontroller.demanderReinitialisation);
router.post('/reinitialisation-mot-de-passe', usercontroller.confirmerReinitialisation);
router.get('/profil', verifierToken, usercontroller.montrerProfil);
router.get('/admin/tableau-de-bord', verifierToken, verifierAdmin, usercontroller.tableauAdmin);
router.put('/admin/mot-de-passe/:id', verifierToken, verifierAdmin, usercontroller.adminModifierMotDePasse);

router.get('/show', usercontroller.show)
router.get('/showbyid/:id', usercontroller.showbyid)
router.get('/showbyusername/:username', usercontroller.showbyusername)
router.put('/update/:id', usercontroller.update);
router.delete('/delete/:id', usercontroller.deleteuser );



module.exports=router
