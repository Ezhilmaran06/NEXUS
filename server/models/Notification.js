const mongoose=require('mongoose');
const schema=new mongoose.Schema({user:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},title:{type:String,required:true},message:String,type:{type:String,enum:['incident','deployment','service','system'],default:'system'},read:{type:Boolean,default:false},link:String},{timestamps:true});
module.exports=mongoose.model('Notification',schema);
