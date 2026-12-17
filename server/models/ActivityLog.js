const mongoose=require('mongoose');
const schema=new mongoose.Schema({user:{type:mongoose.Schema.Types.ObjectId,ref:'User'},action:{type:String,required:true},description:String,entityType:String,entityId:mongoose.Schema.Types.ObjectId},{timestamps:true});
schema.index({createdAt:-1});
module.exports=mongoose.model('ActivityLog',schema);
