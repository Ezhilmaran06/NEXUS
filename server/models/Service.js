const mongoose=require('mongoose');
const schema=new mongoose.Schema({name:{type:String,required:true,trim:true},description:String,type:{type:String,enum:['Frontend','API','Database','Cache','Authentication','Worker','Gateway','Payment','Notification'],required:true},environment:{type:String,enum:['Production','Staging','Development'],default:'Production'},endpoint:String,owner:{type:mongoose.Schema.Types.ObjectId,ref:'User'},status:{type:String,enum:['Healthy','Degraded','Down','Maintenance'],default:'Healthy'},version:String},{timestamps:true});
schema.index({name:'text',environment:1,status:1});
module.exports=mongoose.model('Service',schema);
