const mongoose=require('mongoose');
module.exports=mongoose.model('Comment',new mongoose.Schema({incident:{type:mongoose.Schema.Types.ObjectId,ref:'Incident',required:true},author:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},body:{type:String,required:true}},{timestamps:true}));
